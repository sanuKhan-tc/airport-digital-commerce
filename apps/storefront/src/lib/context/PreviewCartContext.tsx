import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import {
  buildMixedCartSnapshot,
  type AirportSiteCode,
  type MixedCartLineItem,
  type MixedCartSnapshot,
} from '@/lib/adapters/mixed-cart-adapter'
import type { Locale } from '../../../../../packages/contracts/src/airport'

export type AddPreviewItemOutcome =
  | { ok: true; totalActiveUnits: number }
  | { ok: false; code: 'AIRPORT_MISMATCH'; message: string }

export type PreviewCartContextValue = {
  airportCode: AirportSiteCode
  hasUserSelections: boolean
  items: MixedCartLineItem[]
  totalUnits: number
  addPreviewItem: (item: MixedCartLineItem, locale?: Locale) => AddPreviewItemOutcome
  setConnectedCart: (cart: MixedCartSnapshot) => void
  markItemExpiredPreview: (itemId: string, locale: Locale) => void
  switchAirport: (nextAirport: AirportSiteCode) => void
  resetSession: () => void
  getCartSnapshot: (locale: Locale) => MixedCartSnapshot
}

const PreviewCartContext = createContext<PreviewCartContextValue | null>(null)

export function PreviewCartProvider({ children }: { children: ReactNode }) {
  // Strictly in-memory React state — resets on full page refresh; never persisted to browser storage.
  const [airportCode, setAirportCode] = useState<AirportSiteCode>('AUH')
  const [hasUserSelections, setHasUserSelections] = useState<boolean>(false)
  const [items, setItems] = useState<MixedCartLineItem[]>([])

  const addPreviewItem = useCallback(
    (candidate: MixedCartLineItem, locale: Locale = 'en'): AddPreviewItemOutcome => {
      if (hasUserSelections && candidate.airportCode !== airportCode) {
        return {
          ok: false,
          code: 'AIRPORT_MISMATCH',
          message:
            locale === 'ar'
              ? `السلة الحالية مقيدة بمطار ${airportCode}. قم بتبديل المطار أو تفريغ السلة لإضافة عناصر من ${candidate.airportCode}.`
              : `Your preview cart is scoped to ${airportCode}. Switch airport or clear the cart to add items from ${candidate.airportCode}.`,
        }
      }

      let nextTotal = 0
      setAirportCode(candidate.airportCode)
      setHasUserSelections(true)
      setItems((prev) => {
        const base = hasUserSelections ? prev : []
        const existing = base.find((entry) => entry.id === candidate.id)
        const nextItems = existing
          ? base.map((entry) =>
              entry.id === candidate.id
                ? {
                    ...entry,
                    ...candidate,
                    quantity: Math.min(entry.maxQuantity, entry.quantity + candidate.quantity),
                  }
                : entry,
            )
          : [...base, candidate]
        nextTotal = nextItems.reduce((sum, entry) => sum + entry.quantity, 0)
        return nextItems
      })

      return { ok: true, totalActiveUnits: nextTotal || candidate.quantity }
    },
    [airportCode, hasUserSelections],
  )

  const setConnectedCart = useCallback((cart: MixedCartSnapshot) => {
    setAirportCode(cart.airportCode)
    setItems(cart.items)
    setHasUserSelections(true)
  }, [])

  const markItemExpiredPreview = useCallback((itemId: string, locale: Locale) => {
    setHasUserSelections(true)
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== itemId) return item
        return {
          ...item,
          status: 'preview_expired',
          statusLabel: locale === 'ar' ? 'منتهي في المعاينة' : 'Expired in Preview',
          statusDetail:
            locale === 'ar'
              ? 'انتهت صلاحية نافذة المعاينة الاسترشادية لهذا الاختيار. قم بإعادة التحقق في إتمام الطلب أو الإزالة.'
              : 'This synthetic selection window expired in preview. Revalidate it in Checkout Preview or remove it.',
        }
      }),
    )
  }, [])

  const switchAirport = useCallback((nextAirport: AirportSiteCode) => {
    setAirportCode(nextAirport)
    setItems([])
    setHasUserSelections(true)
  }, [])

  const resetSession = useCallback(() => {
    setAirportCode('AUH')
    setItems([])
    setHasUserSelections(false)
  }, [])

  const getCartSnapshot = useCallback(
    (locale: Locale): MixedCartSnapshot => buildMixedCartSnapshot(locale, airportCode, items),
    [airportCode, items],
  )

  const totalUnits = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items],
  )

  const value = useMemo<PreviewCartContextValue>(
    () => ({
      airportCode,
      hasUserSelections,
      items,
      totalUnits,
      addPreviewItem,
      setConnectedCart,
      markItemExpiredPreview,
      switchAirport,
      resetSession,
      getCartSnapshot,
    }),
    [
      airportCode,
      hasUserSelections,
      items,
      totalUnits,
      addPreviewItem,
      setConnectedCart,
      markItemExpiredPreview,
      switchAirport,
      resetSession,
      getCartSnapshot,
    ],
  )

  return <PreviewCartContext.Provider value={value}>{children}</PreviewCartContext.Provider>
}

export function usePreviewCart(): PreviewCartContextValue {
  const ctx = useContext(PreviewCartContext)
  if (!ctx) {
    throw new Error('usePreviewCart must be used inside PreviewCartProvider')
  }
  return ctx
}
