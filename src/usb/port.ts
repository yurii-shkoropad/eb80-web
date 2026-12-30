/** A two-way byte connection to the board. */
export interface Port {
  open(): Promise<void>
  read(): Promise<Uint8Array>
  write(bytes: Uint8Array<ArrayBuffer>): Promise<unknown>
  close(): Promise<void>
}

export const BAUD = 115200
export const CH340_VENDOR = 0x1a86
