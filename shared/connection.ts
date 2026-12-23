// Application close codes deliberately stay outside the SDK's 4000–4010
// range. Only temporary interruptions should start an automatic retry.
export const roomExit = {
  moved: 4101,
  removed: 4102,
  inactive: 4103,
  closed: 4104,
} as const

export const checkpointRejected = 4105
