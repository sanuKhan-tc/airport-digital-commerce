'use client'

import { createContext, useContext, type ReactNode } from 'react'
import { primaryNavigation, type NavCategory } from '@/data/navigation'

type NavigationContextValue = {
  navigation: NavCategory[]
}

const NavigationContext = createContext<NavigationContextValue>({
  navigation: primaryNavigation,
})

export function NavigationProvider({
  navigation,
  children,
}: {
  navigation: NavCategory[]
  children: ReactNode
}) {
  return (
    <NavigationContext.Provider value={{ navigation }}>
      {children}
    </NavigationContext.Provider>
  )
}

export function useNavigation() {
  return useContext(NavigationContext)
}
