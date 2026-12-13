"use client"

import { Button } from "@/components/ui/button"
import { Dialog } from "@/components/ui/dialog"
import { MONTHS, SUPPORTED_FILE_TYPES } from "@/lib/constants"
import {
	useCategoriesQuery,
	useMonthGroupQuery,
	useSettingsQuery,
	useUserQuery
} from "@/lib/queries"
import { ReloadIcon } from "@radix-ui/react-icons"
import { ArrowUpRightIcon, FileTextIcon, TriangleAlertIcon } from "lucide-react"
import { useState } from "react"

import TransactionPdfReportViewer from "@/components/user/TransactionReport/TransactionPdfReportViewer"
import { DateHelper, DateRange } from "@/lib/helper/DateHelper"
import { useDashboardTransactionEntries } from "@/lib/hooks"
import { TransactionReportDocument } from "@fintrack/transaction-report"
import { isNonNullable } from "@fintrack/utils"
import SubSectionTitle from "../SubSectionTitle"
import SelectionDropdown from "@/components/user/SelectionDropdown"
import TransactionCsvDataViewer from "@/components/user/TransactionReport/TransactionCsvDataViewer"

function MonthGroupList(props: {
	monthGroups: DateRange[] | undefined
	onGroup: (dateRange: DateRange) => void
}) {
	const { monthGroups } = props

	if (!isNonNullable(monthGroups)) {
		return (
			<div className="h-full w-full flex flex-col gap-4 items-center justify-center">
				<TriangleAlertIcon className="stroke-destructive" />
				<p className="text-destructive">Error retrieving available periods.</p>
			</div>
		)
	}

	if (monthGroups.length < 1) {
		return (
			<div className="h-full w-full flex flex-col gap-4 items-center justify-center">
				<p className="text-muted-foreground">No reports available.</p>
			</div>
		)
	}

	return (
		<ul>
			{monthGroups
				.filter((v) => isNonNullable(v.from) && isNonNullable(v.to))
				.map((v) => {
					const from = v.from
					if (!isNonNullable(from)) return

					return (
						<li key={JSON.stringify(v)}>
							<Button
								variant="ghost"
								className="w-full h-12 flex items-center justify-start rounded-none"
								onClick={() => props.onGroup(v)}
							>
								<FileTextIcon />
								<span>
									{MONTHS[from.getMonth()]} {from.getFullYear()}
								</span>
								<ArrowUpRightIcon className="w-full ml-auto" />
							</Button>
						</li>
					)
				})}
		</ul>
	)
}

export default function Documents() {
	const [isReportOpen, setIsReportOpen] = useState(false)
	const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined)
	const [selectedFileType, setSelectedFileType] = useState(
		SUPPORTED_FILE_TYPES[0].value
	)

	const userQuery = useUserQuery()
	const settingsQuery = useSettingsQuery()
	const categoriesQuery = useCategoriesQuery()
	const entryQuery = useDashboardTransactionEntries(
		settingsQuery.data?.visibleLedger.id,
		{
			filter: {
				type: "All",
				categories: categoriesQuery.data?.map((v) => v.name) ?? [],
				amountRange: undefined
			},
			period: { timeRange: dateRange, type: "MONTHLY" }
		}
	)
	const monthGroupQuery = useMonthGroupQuery(
		settingsQuery.data?.visibleLedger.id
	)

	const isSafeToShowTransactionViewer =
		isNonNullable(dateRange) &&
		!entryQuery.isFetching &&
		!entryQuery.isLoading &&
		!userQuery.isFetching &&
		!userQuery.isLoading

	return (
		<div className="mt-8">
			<div>
				<SubSectionTitle>Documents</SubSectionTitle>
				<p className="text-sm text-muted-foreground">
					View and download a report on your activities for a selected month.
				</p>
			</div>
			<div className="mt-2">
				<SelectionDropdown
					value={selectedFileType}
					options={SUPPORTED_FILE_TYPES}
					onValueChange={(value) => setSelectedFileType(value)}
				/>
			</div>
			<div className="mt-4 relative h-96 rounded-md border overflow-y-auto">
				{userQuery.isLoading ||
				settingsQuery.isLoading ||
				monthGroupQuery.isLoading ||
				monthGroupQuery.isFetching ? (
					<ReloadIcon className="absolute top-1/2 left-1/2 translate-[-50%] mr-2 h-4 w-4 animate-spin" />
				) : (
					<MonthGroupList
						onGroup={(dateRange) => {
							setDateRange(dateRange)
							setIsReportOpen(true)
						}}
						monthGroups={monthGroupQuery.data?.toReversed()?.map((v) =>
							DateHelper.getMonthStartEnd(
								new Date(v.year ?? 0, (v.month ?? 0) - 1) // Raw Month Group is 1-base indexed
							)
						)}
					/>
				)}
			</div>
			<Dialog open={isReportOpen} onOpenChange={setIsReportOpen}>
				{selectedFileType === "PDF" ? (
					<TransactionPdfReportViewer
						title={`FinTrack Report - ${MONTHS[dateRange?.from?.getMonth() ?? 0]} ${dateRange?.from?.getFullYear()}`}
						isLoading={!isSafeToShowTransactionViewer}
					>
						<TransactionReportDocument
							info={{
								username: userQuery.data?.user_metadata["username"],
								ledger: settingsQuery.data?.visibleLedger.name ?? "",
								locale: navigator.language,
								period: dateRange ?? { from: new Date(), to: new Date() },
								currency: settingsQuery.data?.visibleLedger.currency.name ?? ""
							}}
							entries={
								entryQuery.data?.map((v) => ({
									category: v.category,
									date: new Date(v.date),
									amount: v.amount,
									isPositive: v.type === "Income"
								})) ?? []
							}
						/>
					</TransactionPdfReportViewer>
				) : (
					<TransactionCsvDataViewer
						title={`FinTrack Report - ${MONTHS[dateRange?.from?.getMonth() ?? 0]} ${dateRange?.from?.getFullYear()}`}
						isLoading={!isSafeToShowTransactionViewer}
						entries={entryQuery.data ?? []}
					/>
				)}
			</Dialog>
		</div>
	)
}
