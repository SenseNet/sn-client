import React, { useEffect } from 'react'
import { render, unmountComponentAtNode } from 'react-dom'
import { act } from 'react-dom/test-utils'
import { defaultAuthConfig } from '../src/auth-config'
import AppProviders from '../src/components/app-providers'
import { discoverAuthentication } from '../src/services/local-authentication'

const mockPass = ({ children }: any) => <>{children}</>
const mockExternal = jest.fn()
const mockLocal = jest.fn()
const mockReset = jest.fn()
const mockSnAuthMount = jest.fn()
const mockIdentityServerMount = jest.fn()
const MockExternalProvider = ({ children, url, prepareAuthentication }: any) => {
  useEffect(() => {
    if (url)
      prepareAuthentication(url)
        .then((allowed: boolean) => {
          if (allowed) mockExternal(url)
        })
        .catch(() => {})
  }, [url, prepareAuthentication])
  return <>{children}</>
}
jest.mock('@sensenet/hooks-react', () => ({
  InjectorContext: jest.requireActual('react').createContext(null),
  LoggerContextProvider: (props: any) => mockPass(props),
}))
jest.mock('../src/auth-config', () => ({ defaultAuthConfig: { authType: 'SNAuth' } }))
jest.mock('../src/context', () => ({
  LocalizationProvider: (props: any) => mockPass(props),
  PersonalSettingsContextProvider: (props: any) => mockPass(props),
  ResponsiveContextProvider: (props: any) => mockPass(props),
  ThemeProvider: (props: any) => mockPass(props),
  RepositorySwitchContext: jest.requireActual('react').createContext(null),
  RepositoryProvider: (props: any) => {
    mockIdentityServerMount(props.url)
    return MockExternalProvider(props)
  },
}))
jest.mock('../src/context/sn-auth-repository-provider', () => ({
  SnAuthRepositoryProvider: (props: any) => {
    mockSnAuthMount(props.url)
    return MockExternalProvider(props)
  },
}))
jest.mock('../src/context/local-repository-provider', () => ({
  LocalRepositoryProvider: ({ url, initialResetToken, onResetComplete, selectRepository }: any) => {
    mockLocal(url)
    mockReset(initialResetToken)
    return (
      <div>
        Internal login
        {initialResetToken && <button onClick={onResetComplete}>Complete reset</button>}
        <button onClick={() => selectRepository('https://external.example')}>Choose external repository</button>
      </div>
    )
  },
}))
jest.mock('../src/context/auth-provider', () => ({
  ISAuthProvider: (props: any) => mockPass(props),
  SNAuthProvider: (props: any) => mockPass(props),
}))
jest.mock('../src/context/PathSaver', () => () => null)
jest.mock('../src/context/ShareProvider', () => ({ ShareProvider: (props: any) => mockPass(props) }))
jest.mock('../src/components/dialogs/dialog-provider', () => ({ DialogProvider: (props: any) => mockPass(props) }))
jest.mock('../src/components/grid/Providers/GridLoadingProvider', () => ({
  GridLoadingProvider: (props: any) => mockPass(props),
}))
jest.mock('../src/components/tree/Contexts/TreeLoadingProvider', () => ({
  TreeLoadingProvider: (props: any) => mockPass(props),
}))
jest.mock('../src/components/tree/Contexts/ExpandedItemsProvider', () => (props: any) => mockPass(props))
jest.mock('../src/components/sn-injector', () => ({
  snInjector: { getInstance: () => ({ RegisterProviders: () => {} }) },
}))
jest.mock('../src/services', () => ({}))
jest.mock('../src/services/local-authentication', () => ({
  discoverAuthentication: jest.fn(),
  getLocalRepositories: () => [],
  localSelectedRepository: 'selected-local',
}))
jest.mock('../src/services/repository-session', () => ({
  clearActiveRepositorySelection: jest.fn(),
  hasSnAuthRepositoryTokens: () => false,
  normalizeRepositoryUrl: (url: string) => url.replace(/\/$/, ''),
  startSnAuthRepositoryLogin: jest.fn(),
}))

let element: HTMLDivElement
beforeEach(() => {
  defaultAuthConfig.authType = 'SNAuth'
  jest.clearAllMocks()
  localStorage.clear()
  sessionStorage.clear()
  window.history.replaceState(null, '', '/content/deep-link?repoUrl=https%3A%2F%2Frepo.example')
  element = document.createElement('div')
  document.body.appendChild(element)
})
afterEach(() => {
  act(() => {
    unmountComponentAtNode(element)
  })
  element.remove()
})
const mount = () =>
  act(async () => {
    render(
      <AppProviders>
        <div>Content</div>
      </AppProviders>,
      element,
    )
  })
const choose = (label: string) =>
  act(async () => {
    Array.from(element.querySelectorAll('button'))
      .find((b) => b.textContent === label)!
      .click()
  })

it('requires an explicit choice for Secondary and retains the deep link', async () => {
  ;(discoverAuthentication as jest.Mock).mockResolvedValue({ mode: 'Secondary', local: {} })
  await mount()
  expect(element.textContent).toContain('Choose how to sign in')
  expect(mockExternal).not.toHaveBeenCalled()
  expect(mockLocal).not.toHaveBeenCalled()
  await choose('Use internal authentication')
  expect(mockLocal).toHaveBeenCalledWith('https://repo.example')
  expect(mockExternal).not.toHaveBeenCalled()
  expect(window.location.pathname).toBe('/content/deep-link')
})

it('opens only the external provider after an explicit external choice', async () => {
  ;(discoverAuthentication as jest.Mock).mockResolvedValue({ mode: 'Secondary', local: {} })
  await mount()
  await choose('Use external authentication')
  expect(mockExternal).toHaveBeenCalledWith('https://repo.example')
  expect(mockLocal).not.toHaveBeenCalled()
})

it('opens InternalOnly directly without external discovery or authentication', async () => {
  ;(discoverAuthentication as jest.Mock).mockResolvedValue({ mode: 'InternalOnly', local: {} })
  await mount()
  expect(element.textContent).toContain('Internal login')
  expect(mockExternal).not.toHaveBeenCalled()
})

it('does not switch to local authentication when discovery fails', async () => {
  ;(discoverAuthentication as jest.Mock).mockRejectedValue(new Error('network unavailable'))
  await mount()
  expect(mockLocal).not.toHaveBeenCalled()
  expect(mockExternal).not.toHaveBeenCalled()
})

it.each(['/login', '/login/'])('selects the same-origin repository at %s without a query parameter', async (path) => {
  window.history.replaceState(null, '', path)
  localStorage.setItem('authType', 'Local')
  sessionStorage.setItem('selected-local', 'https://previous.example')
  ;(discoverAuthentication as jest.Mock).mockResolvedValue({ mode: 'InternalOnly', local: {} })
  await mount()
  expect(discoverAuthentication).toHaveBeenCalledWith(window.location.origin, expect.any(AbortSignal))
  expect(mockLocal).toHaveBeenLastCalledWith(window.location.origin)
  expect(mockExternal).not.toHaveBeenCalled()
  expect(window.location.search).toBe('')
})

it('keeps an explicit repository override at /login', async () => {
  window.history.replaceState(null, '', '/login?repoUrl=https%3A%2F%2Fother.example')
  ;(discoverAuthentication as jest.Mock).mockResolvedValue({ mode: 'InternalOnly', local: {} })
  await mount()
  expect(discoverAuthentication).toHaveBeenCalledWith('https://other.example', expect.any(AbortSignal))
  expect(mockLocal).toHaveBeenLastCalledWith('https://other.example')
})

it.each(['/', '/login-help'])('does not infer a same-origin repository at %s', async (path) => {
  window.history.replaceState(null, '', path)
  await mount()
  expect(discoverAuthentication).not.toHaveBeenCalled()
  expect(mockLocal).not.toHaveBeenCalled()
  expect(mockExternal).not.toHaveBeenCalled()
})

it.each(['Local', 'SNAuth'])('preserves a reset link before mounting a remembered %s provider', async (previous) => {
  const token = 'r'.repeat(64)
  localStorage.setItem('authType', previous)
  sessionStorage.setItem('selected-local', 'https://previous.example')
  window.history.replaceState(null, '', `/?repoUrl=https%3A%2F%2Frepo.example#localResetToken=${token}`)
  await mount()
  expect(window.location.hash).toBe('')
  expect(mockLocal).toHaveBeenLastCalledWith('https://repo.example')
  expect(mockReset).toHaveBeenLastCalledWith(token)
  expect(mockExternal).not.toHaveBeenCalled()
  expect(discoverAuthentication).not.toHaveBeenCalled()
  expect(JSON.stringify(sessionStorage)).not.toContain(token)
})

it('clears a consumed parent reset token without restarting provider selection', async () => {
  const token = 'r'.repeat(64)
  window.history.replaceState(null, '', `/?repoUrl=https%3A%2F%2Frepo.example#localResetToken=${token}`)
  await mount()
  expect(mockReset).toHaveBeenLastCalledWith(token)
  await choose('Complete reset')
  expect(mockReset).toHaveBeenLastCalledWith(undefined)
  expect(mockLocal).toHaveBeenLastCalledWith('https://repo.example')
  expect(mockExternal).not.toHaveBeenCalled()
  expect(discoverAuthentication).not.toHaveBeenCalled()
})

it.each(['IdentityServer', 'SNAuth'] as const)(
  'retains the selected %s mode on callback remount without discarding the previous local selection',
  async (externalMode) => {
    defaultAuthConfig.authType = externalMode
    window.history.replaceState(null, '', '/')
    localStorage.setItem('authType', 'Local')
    sessionStorage.setItem('selected-local', 'https://previous.example')
    sessionStorage.setItem('previous-local-session', 'preserved-session')
    ;(discoverAuthentication as jest.Mock).mockResolvedValue(null)
    await mount()
    await choose('Choose external repository')
    expect(mockExternal).toHaveBeenCalledWith('https://external.example')
    expect(localStorage.getItem('authType')).toBe(externalMode)
    act(() => {
      unmountComponentAtNode(element)
    })
    mockLocal.mockClear()
    window.history.replaceState(
      null,
      '',
      externalMode === 'IdentityServer'
        ? '/authentication/login-callback?code=fixture'
        : '/authentication/callback?auth_code=fixture',
    )
    await mount()
    expect(mockLocal).not.toHaveBeenCalled()
    expect(localStorage.getItem('authType')).toBe(externalMode)
    expect(sessionStorage.getItem('selected-local')).toBe('https://previous.example')
    expect(sessionStorage.getItem('previous-local-session')).toBe('preserved-session')
  },
)

it.each(['Local', 'IdentityServer'])(
  'routes a transaction-specific SNAuth callback despite the globally remembered %s mode',
  async (previousMode) => {
    localStorage.setItem('authType', previousMode)
    sessionStorage.setItem('selected-local', 'https://previous.example')
    window.history.replaceState(
      null,
      '',
      `/authentication/callback/${'p'.repeat(43)}?auth_code=fixture&repoUrl=https%3A%2F%2Fwrong.example`,
    )
    await mount()
    expect(mockSnAuthMount).toHaveBeenCalledWith('')
    expect(mockIdentityServerMount).not.toHaveBeenCalled()
    expect(mockLocal).not.toHaveBeenCalled()
    expect(discoverAuthentication).not.toHaveBeenCalled()
    expect(mockExternal).not.toHaveBeenCalled()
    expect(element.textContent).not.toContain('Choose how to sign in')
    expect(localStorage.getItem('authType')).toBe(previousMode)
    expect(sessionStorage.getItem('selected-local')).toBe('https://previous.example')
  },
)
