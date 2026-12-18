import os from 'os'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl'

const VIRTUAL_ADAPTER_RE =
  /vmware|virtualbox|vbox|hyper-v|wsl|vethernet|loopback|tailscale|zerotier|hamachi|wireguard|openvpn|local area connection\*/i

function getRealLanIps() {
  const realIps = new Set()
  for (const [name, addrs] of Object.entries(os.networkInterfaces())) {
    if (!addrs || VIRTUAL_ADAPTER_RE.test(name)) continue
    for (const addr of addrs) {
      if (
        addr.family === 'IPv4' &&
        !addr.internal &&
        !addr.address.startsWith('192.168.137.')
      ) {
        realIps.add(addr.address)
      }
    }
  }
  return realIps
}

function attachNetworkFilter(server) {
  const origPrintUrls = server.printUrls.bind(server)
  server.printUrls = () => {
    if (server.resolvedUrls?.network) {
      const realIps = getRealLanIps()
      server.resolvedUrls.network = server.resolvedUrls.network.filter((url) => {
        try {
          return realIps.has(new URL(url).hostname)
        } catch {
          return true
        }
      })
    }
    origPrintUrls()
  }
}

function filterVirtualNetworkUrls() {
  return {
    name: 'filter-virtual-network-urls',
    configureServer: attachNetworkFilter,
    configurePreviewServer: attachNetworkFilter,
  }
}

export default defineConfig({
  plugins: [react(), basicSsl(), filterVirtualNetworkUrls()],
  define: {
    global: 'window',
  },
  server: {
    host: true,
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, '/api')
      },
      '/uploads': {
        target: 'http://localhost:8080',
        changeOrigin: true
      },
      '/ws': {
        target: 'http://localhost:8080',
        changeOrigin: true,
        ws: true
      }
    }
  }
})
