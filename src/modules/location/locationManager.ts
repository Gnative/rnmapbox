import {
  NativeModules,
  NativeEventEmitter,
  AppState,
  type NativeEventSubscription,
  type EmitterSubscription,
  type AppStateStatus,
  Platform,
  type EventSubscription,
  TurboModuleRegistry,
} from 'react-native';

import type { Spec as NativeRNMBXLocationModuleSpec } from '../../specs/NativeRNMBXLocationModule';

const Mapbox = NativeModules.RNMBXModule;

// Loaded lazily (#4388); stop() runs on every background transition, so it must not be the first read.
let mapboxLocationManager: NativeRNMBXLocationModuleSpec | undefined;

function getMapboxLocationManager(): NativeRNMBXLocationModuleSpec {
  if (mapboxLocationManager === undefined) {
    mapboxLocationManager =
      Platform.OS === 'android'
        ? TurboModuleRegistry.getEnforcing<NativeRNMBXLocationModuleSpec>(
            'RNMBXLocationModule',
          )
        : (NativeModules.RNMBXLocationModule as NativeRNMBXLocationModuleSpec);
  }
  return mapboxLocationManager;
}

let locationModuleEventEmitter: NativeEventEmitter | null | undefined;

export function getLocationModuleEventEmitter(): NativeEventEmitter | null {
  if (locationModuleEventEmitter === undefined) {
    const isTurbo =
      typeof getMapboxLocationManager().onLocationUpdate === 'function';
    locationModuleEventEmitter =
      Platform.OS === 'ios' || (Platform.OS === 'android' && !isTurbo)
        ? new NativeEventEmitter(getMapboxLocationManager() as any)
        : null;
  }
  return locationModuleEventEmitter;
}

/**
 * Location sent by locationManager
 */
export interface Location {
  coords: Coordinates;
  timestamp?: number;
}

export interface MapUpdatesPauseState {
  pauseCount: number;
  isPaused: boolean;
  unnamedPauseCount: number;
  origins: string[];
}

/**
 * Coorinates sent by locationManager
 */
interface Coordinates {
  /**
   * The compass heading in degrees (magnetic north on Android), supplied by the platform's orientation sensors.
   * Heading is used to describe the direction the device is pointing to (the value of the compass).
   * Available when the provider has a compass reading; independent of movement course.
   */
  heading?: number;

  /**
   * The direction in which the device is traveling, measured in degrees and relative to due north.
   * The course refers to the direction the device is actually moving (not the same as heading).
   */
  course?: number;

  /**
   * The instantaneous speed of the device, measured in meters per second.
   */
  speed?: number;

  /**
   * The latitude in degrees.
   */
  latitude: number;

  /**
   * The longitude in degrees.
   */
  longitude: number;

  /**
   * The radius of uncertainty for the location, measured in meters.
   */
  accuracy?: number;

  /**
   * The altitude, measured in meters.
   */
  altitude?: number;
}

/**
 * LocationManager is a singleton, see `locationManager`
 */
export class LocationManager {
  _listeners: ((location: Location) => void)[];
  _lastKnownLocation: Location | null;
  _isListening: boolean;
  _requestsAlwaysUse: boolean;
  subscription: EmitterSubscription | EventSubscription | null;
  _appStateListener: NativeEventSubscription;
  _minDisplacement?: number;
  _mapUpdatesPauseCount: number;
  _mapUpdatesPauseOrigins: Set<string>;
  _mapUpdatesPauseListeners: ((state: MapUpdatesPauseState) => void)[];
  _locationUpdateListeners: ((location: Location) => void)[];

  constructor() {
    this._listeners = [];
    this._lastKnownLocation = null;
    this._isListening = false;
    this._requestsAlwaysUse = false;
    this._onUpdate = this._onUpdate.bind(this);
    this.subscription = null;
    this._mapUpdatesPauseCount = 0;
    this._mapUpdatesPauseOrigins = new Set();
    this._mapUpdatesPauseListeners = [];
    this._locationUpdateListeners = [];

    this._appStateListener = AppState.addEventListener(
      'change',
      this._handleAppStateChange.bind(this),
    );
  }

  async getLastKnownLocation() {
    if (!this._lastKnownLocation) {
      let lastKnownLocation;

      // as location can be brittle it might happen,
      // that we get an exception from native land
      // let's silently catch it and simply log out
      // instead of throwing an exception
      try {
        lastKnownLocation =
          await getMapboxLocationManager().getLastKnownLocation();
      } catch (error) {
        console.warn('locationManager Error: ', error);
      }

      if (!this._lastKnownLocation && lastKnownLocation) {
        this._lastKnownLocation = lastKnownLocation;
      }
    }

    return this._lastKnownLocation;
  }

  addListener(listener: (location: Location) => void) {
    if (!this._isListening) {
      this.start();
    }
    if (!this._listeners.includes(listener)) {
      this._listeners.push(listener);

      if (this._lastKnownLocation) {
        listener(this._lastKnownLocation);
      }
    }
  }

  removeListener(listener: (location: Location) => void) {
    this._listeners = this._listeners.filter((l) => l !== listener);
    if (this._listeners.length === 0) {
      this.stop();
    }
  }

  removeAllListeners() {
    this._listeners = [];
    this.stop();
  }

  _handleAppStateChange(appState: AppStateStatus) {
    if (!this._requestsAlwaysUse) {
      if (appState === 'background') {
        this.stop();
      } else if (appState === 'active') {
        if (this._listeners.length > 0) {
          this.start();
        }
      }
    }
  }

  start(displacement = -1) {
    let validDisplacement = 1;
    if (
      displacement === -1 ||
      displacement === null ||
      displacement === undefined
    ) {
      validDisplacement = this._minDisplacement || -1;
    } else {
      validDisplacement = displacement;
    }

    if (!this._isListening) {
      getMapboxLocationManager().start(validDisplacement);
      //Determine if TurboModules (new architecture) are available.

      const eventEmitter = getLocationModuleEventEmitter();
      if (eventEmitter) {
        // Cast to match NativeEventEmitter's strict signature - runtime behavior is correct
        this.subscription = eventEmitter.addListener(
          Mapbox.LocationCallbackName.Update,
          this._onUpdate as (...args: readonly Object[]) => unknown,
        );
      } else {
        this.subscription = getMapboxLocationManager().onLocationUpdate(
          (location: any) => {
            this._onUpdate(location.payload);
          },
        );
      }

      this._isListening = true;
    }
  }

  stop() {
    mapboxLocationManager?.stop();

    if (this._isListening && this.subscription) {
      this.subscription.remove();
    }

    this._isListening = false;
  }

  setMinDisplacement(minDisplacement: number) {
    this._minDisplacement = minDisplacement;
    getMapboxLocationManager().setMinDisplacement(minDisplacement);
  }

  setRequestsAlwaysUse(requestsAlwaysUse: boolean) {
    getMapboxLocationManager().setRequestsAlwaysUse(requestsAlwaysUse);
    this._requestsAlwaysUse = requestsAlwaysUse;
  }

  setHeadingUpdatesEnabled(enabled: boolean) {
    if (getMapboxLocationManager().setHeadingUpdatesEnabled) {
      getMapboxLocationManager().setHeadingUpdatesEnabled(enabled);
    }
  }

  _onUpdate(location: Location) {
    this._lastKnownLocation = location;

    this._listeners.forEach((l) => l(location));
    this._locationUpdateListeners.forEach((listener) => listener(location));
  }

  /**
   * simulates location updates, experimental  [V10, iOS only]
   */
  _simulateHeading(changesPerSecond: number, increment: number) {
    getMapboxLocationManager().simulateHeading(changesPerSecond, increment);
  }

  /**
   * Sets the period at which location events will be sent over the React Native bridge.
   * Applies to position and compass heading events on both platforms.
   * The default is 0, aka no limit.
   *
   * @example
   * locationManager.setLocationEventThrottle(500);
   *
   * @param {Number} throttleValue event throttle value in ms.
   * @return {void}
   */
  setLocationEventThrottle(throttleValue: number) {
    getMapboxLocationManager().setLocationEventThrottle(throttleValue);
  }

  addLocationUpdateListener(
    listener: (location: Location) => void
  ) {
    if (!this._locationUpdateListeners.includes(listener)) {
      this._locationUpdateListeners.push(listener);
    }

    return {
      remove: () => this.removeLocationUpdateListener(listener),
    };
  }

  removeLocationUpdateListener(
    listener: (location: Location) => void
  ) {
    this._locationUpdateListeners = this._locationUpdateListeners.filter(
      (l) => l !== listener
    );
  }

  getMapUpdatesPauseState() {
    return {
      pauseCount: this._getMapUpdatesPauseCount(),
      isPaused: this._getMapUpdatesPauseCount() > 0,
      unnamedPauseCount: this._mapUpdatesPauseCount,
      origins: Array.from(this._mapUpdatesPauseOrigins),
    };
  }

  addMapUpdatesPauseListener(
    listener: (state: MapUpdatesPauseState) => void
  ) {
    if (!this._mapUpdatesPauseListeners.includes(listener)) {
      this._mapUpdatesPauseListeners.push(listener);
    }

    listener(this.getMapUpdatesPauseState());

    return {
      remove: () => this.removeMapUpdatesPauseListener(listener),
    };
  }

  removeMapUpdatesPauseListener(
    listener: (state: MapUpdatesPauseState) => void
  ) {
    this._mapUpdatesPauseListeners = this._mapUpdatesPauseListeners.filter(
      (l) => l !== listener
    );
  }

  _notifyMapUpdatesPauseListeners() {
    const state = this.getMapUpdatesPauseState();
    this._mapUpdatesPauseListeners.forEach((listener) => listener(state));
  }

  _getMapUpdatesPauseCount() {
    return this._mapUpdatesPauseCount + this._mapUpdatesPauseOrigins.size;
  }

  pauseUpdates(origin?: string) {
    const wasPaused = this._getMapUpdatesPauseCount() > 0;
    let didChange = false;

    if (origin) {
      if (!this._mapUpdatesPauseOrigins.has(origin)) {
        this._mapUpdatesPauseOrigins.add(origin);
        didChange = true;
      }
    } else {
      this._mapUpdatesPauseCount += 1;
      didChange = true;
    }

    if (!didChange) {
      return;
    }

    if (!wasPaused) {
      getMapboxLocationManager().pauseUpdates();
    }

    this._notifyMapUpdatesPauseListeners();
  }

  resumeUpdates(clearAllOrOrigin: boolean | string = false) {
    const wasPaused = this._getMapUpdatesPauseCount() > 0;
    let didChange = false;

    if (clearAllOrOrigin === true) {
      this._mapUpdatesPauseCount = 0;
      this._mapUpdatesPauseOrigins.clear();
      didChange = wasPaused;
    } else if (typeof clearAllOrOrigin === 'string') {
      didChange = this._mapUpdatesPauseOrigins.delete(clearAllOrOrigin);
    } else {
      if (this._mapUpdatesPauseCount === 0) {
        return;
      }

      this._mapUpdatesPauseCount -= 1;
      didChange = true;
    }

    if (!didChange) {
      return;
    }

    if (wasPaused && this._getMapUpdatesPauseCount() === 0) {
      getMapboxLocationManager().resumeUpdates(clearAllOrOrigin === true);
    }

    this._notifyMapUpdatesPauseListeners();
  }
}

export default new LocationManager();
