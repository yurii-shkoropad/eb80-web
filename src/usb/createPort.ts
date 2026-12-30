import { Ch340Port } from './ch340Port.ts'
import type { Port } from './port.ts'
import { WebSerialPort } from './webSerialPort.ts'

/**
 * Android: WebUSB with our own CH340 driver, because Chrome has none there.
 * Computer: Web Serial, which uses the driver of the operating system.
 */
export function createPort(): Port | null {
  const android = /Android/i.test(navigator.userAgent)
  if (android && 'usb' in navigator) return new Ch340Port()
  if ('serial' in navigator) return new WebSerialPort()
  if ('usb' in navigator) return new Ch340Port()
  return null
}
