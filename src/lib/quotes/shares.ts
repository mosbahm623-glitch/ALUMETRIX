import { supabase } from '../supabase'

/** The live link of a quote: its secret token, when it ends (empty = never by itself) and when it was made. */
export type Share = { token: string; expires_at: string | null; created_at: string }

/** The quote's live link, if it has one. Only admin and owner can read it: the database shows nobody else. */
export const fetchShare = (quoteId: string) =>
  supabase
    .from('quote_shares')
    .select('token,expires_at,created_at')
    .eq('quote_id', quoteId)
    .is('revoked_at', null)
    .returns<Share[]>()
    .maybeSingle()

/** A new link for an issued quote. The one it had before stops working. */
export const createShare = (quoteId: string) => supabase.rpc('create_quote_share', { p_quote: quoteId })

export const revokeShare = (quoteId: string) => supabase.rpc('revoke_quote_share', { p_quote: quoteId })

/** What the customer opens with the link: no sign-in, one quote, the figures of the printed sheet. */
export const fetchSharedQuote = (token: string) => supabase.rpc('shared_quote', { p_token: token })

/** The address the customer opens. The app lives under a base path and uses hash routes, so it is built from both. */
export const shareUrl = (origin: string, base: string, token: string) => `${origin}${base}#/share/${token}`

/** none: no link yet · live: opens now · ended: its days are over (a new link can be made). */
export function shareState(share: Pick<Share, 'expires_at'> | null, now: Date): 'none' | 'live' | 'ended' {
  if (!share) return 'none'
  return share.expires_at !== null && new Date(share.expires_at) <= now ? 'ended' : 'live'
}

/** The day a link ends, as the person reads dates (day-month-year, local), or '' when it does not end by itself. */
export const shareEndDay = (share: Pick<Share, 'expires_at'>) =>
  share.expires_at === null ? '' : new Date(share.expires_at).toLocaleDateString('en-CA').split('-').reverse().join('-')
