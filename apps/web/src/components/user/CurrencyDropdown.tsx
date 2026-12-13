"use client"

import SelectionDropdown, {
	DropdownOption
} from "@/components/user/SelectionDropdown"
import { Currency } from "@/types/Currency"

export interface CurrencyDropdownProps {
	currencies: Currency[]
	value?: Currency
	onValueChange: (currency: Currency) => void
	disabled?: boolean
	placeholder?: string
	className?: string
}

function getCurrencyKey(currency: Currency): string {
	return String(currency.id)
}

/**
 * Currency selection dropdown built on top of SelectionDropdown.
 */
export default function CurrencyDropdown({
	currencies,
	value,
	onValueChange,
	disabled,
	placeholder = "Select a currency",
	className
}: CurrencyDropdownProps) {
	const options: DropdownOption<Currency>[] = currencies.map((currency) => ({
		label: currency.name,
		value: currency,
		key: getCurrencyKey(currency)
	}))

	return (
		<SelectionDropdown
			options={options}
			value={value}
			onValueChange={onValueChange}
			getOptionKey={getCurrencyKey}
			disabled={disabled}
			placeholder={placeholder}
			className={className}
		/>
	)
}
