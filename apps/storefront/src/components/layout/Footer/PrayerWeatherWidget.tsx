import { ClockTowerIcon, SunIcon } from '@/components/icons'

type PrayerWeatherWidgetProps = {
  nextPrayerDate?: string
  nextPrayerTime?: string
  temperatureCelsius?: number
}

/**
 * Small live-data widget in the footer. Values are passed in as props (with
 * sane defaults) so a real prayer-time/weather API can be wired in later
 * without touching this component's markup.
 */
export function PrayerWeatherWidget({
  nextPrayerDate = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
  nextPrayerTime = '12:12',
  temperatureCelsius = 24,
}: PrayerWeatherWidgetProps) {
  return (
    <div className="footer-status">
      <div className="footer-status__prayer">
        <div className="footer-status__heading opacity-75">
          <p className="fs-body-sm font-medium">Prayer Time:</p>
          <ClockTowerIcon size={20} aria-hidden />
        </div>

        <div className="footer-status__prayer-details">
          <div>
            <span className="fs-body-xs font-normal">Next Prayer</span>
            <strong className="fs-body-md font-normal">Dhuhr</strong>
          </div>
          <div className="footer-status__prayer-time">
            <span className="fs-body-xs font-normal">{nextPrayerDate}</span>
            <strong className="fs-body-md font-normal">{nextPrayerTime}</strong>
          </div>
        </div>
      </div>

      <div className="footer-status__weather">
        <SunIcon size={34} aria-hidden />
        <span>{temperatureCelsius}°C</span>
      </div>
    </div>
  )
}
