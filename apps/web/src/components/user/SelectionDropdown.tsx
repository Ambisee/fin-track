"use client"

import { Button } from "@/components/ui/button"
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuTrigger
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"
import { CaretSortIcon } from "@radix-ui/react-icons"

export interface DropdownOption<TValue = string> {
	label: string
	value: TValue
	key?: string
}

export interface SelectionDropdownProps<TValue = string> {
	options: readonly DropdownOption<TValue>[]
	value?: TValue
	onValueChange: (value: TValue) => void
	getOptionKey?: (value: TValue) => string
	placeholder?: string
	disabled?: boolean
	className?: string
	contentClassName?: string
}

function defaultGetOptionKey<TValue>(value: TValue): string {
	return String(value)
}

/**
 * Generic single-selection dropdown built on Radix DropdownMenu primitives.
 */
export default function SelectionDropdown<TValue = string>({
	options,
	value,
	onValueChange,
	getOptionKey = defaultGetOptionKey,
	placeholder = "Select a value",
	disabled = false,
	className,
	contentClassName
}: SelectionDropdownProps<TValue>) {
	const resolveKey = (option: DropdownOption<TValue>) =>
		option.key ?? getOptionKey(option.value)

	const selectedKey = value !== undefined ? getOptionKey(value) : ""
	const selectedOption = options.find(
		(option) => resolveKey(option) === selectedKey
	)

	const handleValueChange = (nextKey: string) => {
		const matched = options.find((option) => resolveKey(option) === nextKey)
		if (matched) {
			onValueChange(matched.value)
		}
	}

	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button
					type="button"
					disabled={disabled}
					variant="outline"
					className={cn(
						"w-50 justify-between",
						!selectedOption && "text-muted-foreground",
						className
					)}
				>
					<span className="truncate">
						{selectedOption ? selectedOption.label : placeholder}
					</span>
					<CaretSortIcon className="ml-2 h-4 w-4 shrink-0 opacity-50" />
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent
				align="start"
				className={cn(
					"w-[var(--radix-dropdown-menu-trigger-width)] max-h-60 overflow-y-auto",
					contentClassName
				)}
			>
				<DropdownMenuRadioGroup
					value={selectedOption ? selectedKey : undefined}
					onValueChange={handleValueChange}
				>
					{options.map((option) => {
						const optionKey = resolveKey(option)
						return (
							<DropdownMenuRadioItem
								key={optionKey}
								value={optionKey}
								className="cursor-pointer"
							>
								{option.label}
							</DropdownMenuRadioItem>
						)
					})}
				</DropdownMenuRadioGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	)
}
