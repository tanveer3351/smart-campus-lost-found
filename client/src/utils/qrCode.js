import qrGeneratorScript from '../../../js/qrcode-generator.js?url'

let qrGeneratorPromise

function loadQrGenerator() {
  if (typeof window.qrcode === 'function') {
    return Promise.resolve(window.qrcode)
  }

  if (!qrGeneratorPromise) {
    qrGeneratorPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = qrGeneratorScript
      script.onload = () => {
        if (typeof window.qrcode === 'function') {
          resolve(window.qrcode)
        } else {
          reject(new Error('The QR generator script did not load.'))
        }
      }
      script.onerror = () => {
        qrGeneratorPromise = undefined
        reject(new Error('The QR generator script did not load.'))
      }
      document.head.append(script)
    })
  }

  return qrGeneratorPromise
}

export default loadQrGenerator
