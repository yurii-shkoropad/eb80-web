import { BAUD, CH340_VENDOR, type Port } from './port.ts'

// Commands of the CH340 chip, from the Linux driver (drivers/usb/serial/ch341.c)
const INIT = 0xa1
const WRITE_REGISTER = 0x9a
const MODEM_LINES = 0xa4
const CLOCK = 1532620800

/** Driver for the CH340 USB-to-serial chip, on top of WebUSB. */
export class Ch340Port implements Port {
  private device?: USBDevice
  private input?: USBEndpoint
  private output?: USBEndpoint

  async open() {
    const device = await navigator.usb.requestDevice({ filters: [{ vendorId: CH340_VENDOR }] })
    this.device = device
    await device.open()
    if (!device.configuration) await device.selectConfiguration(1)

    for (const { interfaceNumber, alternate } of device.configuration?.interfaces ?? []) {
      const bulk = alternate.endpoints.filter((e) => e.type === 'bulk')
      this.input = bulk.find((e) => e.direction === 'in')
      this.output = bulk.find((e) => e.direction === 'out')
      if (this.input && this.output) {
        await device.claimInterface(interfaceNumber)
        await this.configure()
        return
      }
    }
    throw new Error('This USB device is not a CH340')
  }

  /** Sends a command to the CH340 itself, not to the board. */
  private async command(request: number, value = 0, index = 0) {
    const result = await this.device!.controlTransferOut({
      requestType: 'vendor', recipient: 'device', request, value, index,
    })
    if (result.status !== 'ok') throw new Error(`CH340 setup failed (${request.toString(16)})`)
  }

  private async configure() {
    // Speed: the chip divides its clock by (0x10000 - rate)
    const rate = 0x10000 - Math.floor(CLOCK / BAUD)
    await this.command(INIT)
    await this.command(WRITE_REGISTER, 0x1312, (rate & 0xff00) | 0x83)
    await this.command(WRITE_REGISTER, 0x0f2c, rate & 0xff)
    await this.command(WRITE_REGISTER, 0x2518, 0xc3) // 8 data bits, no parity, 1 stop bit
    await this.command(MODEM_LINES, 0xff9f) // DTR and RTS on
  }

  async read() {
    const { endpointNumber, packetSize } = this.input!
    const { status, data } = await this.device!.transferIn(endpointNumber, packetSize)
    if (status === 'stall') await this.device!.clearHalt('in', endpointNumber)
    if (!data) return new Uint8Array()
    return new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
  }

  write(bytes: Uint8Array<ArrayBuffer>) {
    return this.device!.transferOut(this.output!.endpointNumber, bytes)
  }

  async close() {
    await this.device?.close()
  }
}
