import { BAUD, CH340_VENDOR, type Port } from './port.ts'

export class WebSerialPort implements Port {
  private port?: SerialPort
  private reader?: ReadableStreamDefaultReader<Uint8Array>
  private writer?: WritableStreamDefaultWriter<Uint8Array>

  async open() {
    this.port = await navigator.serial.requestPort({ filters: [{ usbVendorId: CH340_VENDOR }] })
    await this.port.open({ baudRate: BAUD })
    this.reader = this.port.readable!.getReader()
    this.writer = this.port.writable!.getWriter()
  }

  async read() {
    const { value, done } = await this.reader!.read()
    if (done) throw new Error('The port was closed')
    return value
  }

  write(bytes: Uint8Array<ArrayBuffer>) {
    return this.writer!.write(bytes)
  }

  async close() {
    await this.reader?.cancel().catch(() => {})
    this.reader?.releaseLock()
    this.writer?.releaseLock()
    await this.port?.close()
  }
}
