import {
  CareersIcon,
  ContactUsIcon,
  CorporateIcon,
  DigitalAccessibilityIcon,
  MediaCenterIcon,
} from '@/components/icons'
import type { ComponentType } from 'react'
import type { IconProps } from '@/components/icons'

export type FooterUtilityLink = {
  icon: ComponentType<IconProps>
  label: string
  href: string
}

/** Order matches Figma footer grid: Contact | Corporate/Careers | Accessibility/Media. */
export const footerUtilityLinks: FooterUtilityLink[] = [
  { icon: ContactUsIcon, label: 'Contact Us', href: '/contact-us' },
  { icon: CorporateIcon, label: 'Corporate', href: '/corporate' },
  { icon: DigitalAccessibilityIcon, label: 'Digital Accessibility', href: '/digital-accessibility' },
  { icon: CareersIcon, label: 'Careers', href: '/careers' },
  { icon: MediaCenterIcon, label: 'Media Center', href: '/media-center' },
]
