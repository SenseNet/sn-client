export interface SnAuthConfiguration {
  callbackUri: string
  useUniqueCallbackPath?: boolean
  checkExternalLoginAvailability?: (destination: string) => Promise<boolean>
}
