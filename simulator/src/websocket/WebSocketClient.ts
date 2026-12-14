export type FrameCallback = (frame: any) => void
export type StateChangeCallback = (state: any) => void
export type ErrorCallback = (error: string) => void

export interface WSMessage {
  type: 'frame' | 'state_change' | 'error' | 'connected' | 'disconnected'
  payload?: any
  state?: string
  valence?: number
  arousal?: number
  message?: string
}

export class WebSocketClient {
  private ws: WebSocket | null = null
  private url: string
  private reconnectAttempts = 0
  private maxReconnectAttempts = 5
  private reconnectDelay = 1000
  private onFrameCallback: FrameCallback | null = null
  private onStateChangeCallback: StateChangeCallback | null = null
  private onErrorCallback: ErrorCallback | null = null
  private isConnecting = false
  private shouldReconnect = true

  constructor(
    onFrame: FrameCallback,
    onStateChange: StateChangeCallback,
    onError: ErrorCallback,
    url = 'ws://localhost:8080'
  ) {
    this.onFrameCallback = onFrame
    this.onStateChangeCallback = onStateChange
    this.onErrorCallback = onError
    this.url = url
  }

  connect(): void {
    if (this.ws?.readyState === WebSocket.OPEN || this.isConnecting) return

    this.isConnecting = true
    this.shouldReconnect = true

    try {
      this.ws = new WebSocket(this.url)
      this.ws.binaryType = 'arraybuffer'

      this.ws.onopen = () => {
        console.log('WebSocket connected')
        this.isConnecting = false
        this.reconnectAttempts = 0
        this.reconnectDelay = 1000
        this.send({ type: 'ping' })
      }

      this.ws.onmessage = (event) => {
        try {
          const data = typeof event.data === 'string'
            ? JSON.parse(event.data)
            : JSON.parse(new TextDecoder().decode(event.data))
          this.handleMessage(data)
        } catch (e) {
          console.warn('Failed to parse WS message:', e)
        }
      }

      this.ws.onclose = () => {
        console.log('WebSocket disconnected')
        this.isConnecting = false
        if (this.shouldReconnect && this.reconnectAttempts < this.maxReconnectAttempts) {
          this.reconnectAttempts++
          setTimeout(() => this.connect(), this.reconnectDelay)
          this.reconnectDelay = Math.min(this.reconnectDelay * 1.5, 10000)
        }
      }

      this.ws.onerror = (error) => {
        console.error('WebSocket error:', error)
        this.onErrorCallback?.('Connection error')
      }
    } catch (e) {
      this.isConnecting = false
      this.onErrorCallback?.(`Failed to create WebSocket: ${e}`)
    }
  }

  disconnect(): void {
    this.shouldReconnect = false
    if (this.ws) {
      this.ws.close()
      this.ws = null
    }
  }

  send(message: object): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message))
    } else {
      console.warn('WebSocket not connected, message dropped:', message)
    }
  }

  private handleMessage(data: WSMessage): void {
    switch (data.type) {
      case 'frame':
        if (data.payload) {
          this.onFrameCallback?.(data.payload)
        }
        break
      case 'state_change':
        this.onStateChangeCallback?.({
          state: data.state,
          valence: data.valence,
          arousal: data.arousal
        })
        break
      case 'error':
        this.onErrorCallback?.(data.message || 'Unknown error')
        break
      case 'connected':
        console.log('Server confirmed connection')
        break
      default:
        console.log('Unknown message type:', data.type)
    }
  }

  setUrl(url: string): void {
    this.url = url
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.disconnect()
    }
    this.connect()
  }

  get connected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN
  }
}