import '../../styles/ui.css'

/**
 * @param {React.InputHTMLAttributes<HTMLInputElement>} props
 */
export default function Input({ className = '', ...props }) {
  return <input className={`ui-input ${className}`} {...props} />
}
