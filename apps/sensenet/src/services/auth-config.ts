import { UserManagerSettings } from '@sensenet/authentication-oidc-react'
import { PATHS } from '../application-paths'
import { withAuthenticationTimeout } from './authentication-availability'

export const getAuthConfig = async (repoUrl: string) => {
  const trimmedRepoUrl = repoUrl.replace(/\/\s*$/, '')
  const settings = await withAuthenticationTimeout(async (signal) => {
    const response = await fetch(`${trimmedRepoUrl}/odata.svc/('Root')/GetClientRequestParameters?clientType=adminui`, {
      signal,
    })
    if (!response.ok) throw new Error('Could not load settings')
    return response.json()
  })

  const mySettings: UserManagerSettings = {
    automaticSilentRenew: true,
    redirect_uri: window.location.origin + PATHS.loginCallback.appPath,
    response_type: 'code',
    scope: 'openid profile sensenet',
    post_logout_redirect_uri: window.location.origin,
    silent_redirect_uri: window.location.origin + PATHS.silentCallback.appPath,
    extraQueryParams: { snrepo: trimmedRepoUrl },
  }

  const userManagerSettings = {
    authServerSettings: settings,
    userManagerSettings: { ...settings, ...mySettings },
  }
  return userManagerSettings
}
