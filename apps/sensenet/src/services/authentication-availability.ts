export async function withAuthenticationTimeout<T>(check: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 8000)
  try {
    return await check(controller.signal)
  } finally {
    clearTimeout(timeout)
  }
}

export const checkSnAuthLoginAvailability = (destination: string): Promise<boolean> =>
  withAuthenticationTimeout(async (signal) => {
    const options: RequestInit = { cache: 'no-store', credentials: 'omit', signal }
    try {
      const response = await fetch(destination, options)
      return response.ok
    } catch (error) {
      if (signal.aborted || !(error instanceof TypeError)) return false
      // Some deployments expose CORS only on the API. A 401 from this endpoint confirms the API is reachable.
      try {
        const response = await fetch(new URL('api/auth/validate-token', destination).href, options)
        return response.status === 401 || response.ok
      } catch {
        return false
      }
    }
  })
