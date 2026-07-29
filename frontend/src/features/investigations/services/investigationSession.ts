import { API_BASE_URL } from '../../../common/api/config'
import type { IInvestigationSession, IPutInvestigationRequest } from '../types'

const readError = async (response: Response, fallback: string) => {
  const body = await response.json().catch(() => null)
  if (Array.isArray(body?.errors)) {
    return body.errors
      .map((error: { reason?: string }) => error.reason)
      .filter(Boolean)
      .join('. ') || fallback
  }

  if (body?.errors && typeof body.errors === 'object') {
    return Object.values(body.errors)
      .flatMap((error) => (Array.isArray(error) ? error : [error]))
      .filter((error): error is string => typeof error === 'string')
      .join('. ') || fallback
  }

  return typeof body?.message === 'string' ? body.message : fallback
}

export const getCurrentInvestigation = async (): Promise<IInvestigationSession | null> => {
  const response = await fetch(`${API_BASE_URL}/api/investigations/current`)
  if (response.status === 404) return null
  if (!response.ok) {
    throw new Error(await readError(response, 'The current investigation could not be restored.'))
  }

  return response.json() as Promise<IInvestigationSession>
}

export const putCurrentInvestigation = async (
  request: IPutInvestigationRequest
): Promise<IInvestigationSession> => {
  const response = await fetch(`${API_BASE_URL}/api/investigations/current`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  })

  if (!response.ok) {
    throw new Error(await readError(response, 'The investigation draft could not be saved.'))
  }

  return response.json() as Promise<IInvestigationSession>
}
