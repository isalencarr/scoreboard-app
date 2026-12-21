import { QRCodeSVG } from 'qrcode.react'
import ControlSheet from './ControlSheet'

/**
 * @param {{
 *   isOpen: boolean
 *   onClose: () => void
 *   url: string
 * }} props
 */
export default function ControlQRModal({ isOpen, onClose, url }) {
  return (
    <ControlSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Controlar pelo celular"
      closeLabel="Fechar"
    >
      <div className="flex flex-col items-center gap-5 pb-2">
        <p className="ctl-footnote text-center">
          Leia o QR code com a câmera do celular para abrir a tela de controle.
        </p>
        <div className="rounded-xl bg-white p-4">
          <QRCodeSVG value={url} size={200} />
        </div>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="break-all text-center text-sm"
          style={{ color: 'var(--ctl-tint)' }}
        >
          {url}
        </a>
      </div>
    </ControlSheet>
  )
}
