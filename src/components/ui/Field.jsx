import { useId } from 'react'
import Input from './Input'
import '../../styles/ui.css'

/**
 * Campo com rótulo acima.
 *
 * O rótulo fica fora do campo, e não como placeholder: o placeholder some
 * quando a pessoa começa a digitar, que é justamente quando ela ainda pode
 * precisar conferir o que o campo pedia.
 *
 * @param {{
 *   label: string
 *   hint?: string
 *   id?: string
 * } & React.InputHTMLAttributes<HTMLInputElement>} props
 */
export default function Field({ label, hint, id, ...props }) {
  const generatedId = useId()
  const inputId = id ?? generatedId

  return (
    <div className="ui-field">
      <label htmlFor={inputId}>{label}</label>
      <Input id={inputId} {...props} />
      {hint && <p className="ui-footnote">{hint}</p>}
    </div>
  )
}
