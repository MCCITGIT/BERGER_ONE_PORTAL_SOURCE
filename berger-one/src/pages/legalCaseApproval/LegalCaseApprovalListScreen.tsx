import { useCallback, useEffect, useMemo, useState } from 'react';
import Select from 'react-select';
import AnimateHeight from 'react-animate-height';
import { FiDownload, FiPaperclip } from 'react-icons/fi';
import { RiFileExcel2Fill } from 'react-icons/ri';
import { MantineReactTable, useMantineReactTable, type MRT_ColumnDef } from 'mantine-react-table';
import Swal from 'sweetalert2';
import { DownloadODOSDemandNotice, GetApplicableTerritory, GetODOSApprovalDealers, GetODOSApprovalDealersExcel, GetODOSApprovalMasters, GetODOSReceivableBillToExcel, SaveODOSLegalAction } from '../../services/api/protectonEpca/Legal/Legal';
import { commonErrorToast, commonSuccessToast } from '../../services/functions/commonToast';

type SelectOption = { value: string; label: string };

type FilterState = {
    region: string;
    depot: string;
    terr: string;
    sbl: string;
    month: string;
    year: string;
    dealerSearch: string;
    status_code: string;
    notice_yn: string;
    notice_yn_ho: string;
    from_value: number | '';
    to_value: number | '';
};

type LegalDealerRow = {
    legal_id?: number;
    region: string;
    depot_name: string;
    depot_code?: string;
    terr_name: string;
    dlr_dealer_code: string;
    dlr_dealer_name: string;
    dlr_mobile?: string;
    depot_manager_name?: string;
    depot_manager_mobile?: string;
    os_amt: number;
    odos_amount?: number;
    current_odos: number;
    os_amt_updt?: number;
    tsi_visit_count?: number;
    tsi_visit_status?: string;
    NoofVisit?: number;
    current_status?: string;
    current_status_code?: string;
    legal_status?: string;
    notice_yn_ho?: string;
    notice_yn_ho_val?: string;
    legal_byno?: string | number;
    notice_desc?: string;
    notice_desc_ho?: string;
    notice_id?: string | number;
    noticeId?: string | number;
    category_code?: string;
    categoryCode?: string;
};

const SELECT_PLACEHOLDER: SelectOption = { value: '', label: 'Select' };
const ALL_OPTION: SelectOption = { value: '', label: 'All' };

const SELECT_MENU_PROPS = {
    menuPortalTarget: typeof document !== 'undefined' ? document.body : undefined,
    menuPosition: 'fixed' as const,
    className: 'w-full text-sm',
    styles: {
        menuPortal: (base: any) => ({ ...base, zIndex: 9999 }),
        menu: (base: any) => ({ ...base, zIndex: 9999 }),
        control: (base: any) => ({
            ...base,
            minHeight: 38,
            height: 38,
        }),
        valueContainer: (base: any) => ({
            ...base,
            height: 38,
            padding: '0 8px',
        }),
        indicatorsContainer: (base: any) => ({
            ...base,
            height: 38,
        }),
        singleValue: (base: any) => ({
            ...base,
            maxWidth: 'calc(100% - 8px)',
        }),
    },
};

const defaultFilters = (): FilterState => ({
    region: '',
    depot: '',
    terr: '',
    sbl: 'ALL',
    month: '',
    year: '',
    dealerSearch: '',
    status_code: 'ALL',
    notice_yn: '',
    notice_yn_ho: '',
    from_value: '',
    to_value: '',
});

const toOptions = (arr?: { code: string; name: string }[]): SelectOption[] =>
    (arr || []).map((item) => ({ value: item.code ?? '', label: item.name ?? item.code ?? '' }));

const optionValue = (options: SelectOption[], value: string): SelectOption =>
    options.find((o) => o.value === value) ?? options[0] ?? SELECT_PLACEHOLDER;

const formatAmount = (value: number | string | null | undefined) => {
    if (value === null || value === undefined || value === '') return 'Rs. 0';
    const num = Number(value);
    if (Number.isNaN(num)) return String(value);
    const abs = Math.abs(num).toLocaleString('en-IN', { maximumFractionDigits: 2 });
    return num < 0 ? `- Rs. ${abs}` : `Rs. ${abs}`;
};

const extractTerritoryOptions = (response: any): SelectOption[] => {
    const payload = response?.data ?? response;
    const rows = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.table)
            ? payload.table
            : Array.isArray(payload?.territories)
                ? payload.territories
                : [];
    return rows
        .map((item: any) => ({
            value: String(item.terr_code ?? item.code ?? item.value ?? ''),
            label: String(item.terr_name ?? item.name ?? item.label ?? item.terr_code ?? item.code ?? ''),
        }))
        .filter((item: SelectOption) => item.value || item.label);
};

const isAllDepot = (depot: string) => !depot || depot.toUpperCase() === 'ALL';

const DetailCell = ({ title, subtitle }: { title?: string; subtitle?: string }) => (
    <div className="leading-tight py-0.5 break-words">
        <div className="text-[11px] text-gray-800">{title || '-'}</div>
        {subtitle ? <div className="text-[10px] text-gray-500 mt-0.5">{subtitle}</div> : null}
    </div>
);

const extractDealerRows = (response: any): LegalDealerRow[] => {
    if (Array.isArray(response?.data)) return response.data;
    if (Array.isArray(response?.data?.dealerList)) return response.data.dealerList;
    if (Array.isArray(response?.dealerList)) return response.dealerList;
    return [];
};

const splitDealerSearch = (search: string) => {
    const value = search.trim();
    if (!value) return { dealer_code: '', dealer_name: '' };
    if (/^\d+$/.test(value)) return { dealer_code: value, dealer_name: '' };
    return { dealer_code: '', dealer_name: value };
};

const buildDealerPayload = (f: FilterState) => {
    const dealer = splitDealerSearch(f.dealerSearch);
    return {
        year: f.year || '',
        month: f.month || '',
        region: f.region || '',
        depot: f.depot || '',
        terr: f.terr || '',
        dealerCode: dealer.dealer_code,
        dealerName: dealer.dealer_name,
        sbl: f.sbl || '',
        noticeYn: f.notice_yn || '',
        noticeYnHo: f.notice_yn_ho || '',
        fromValue: typeof f.from_value === 'number' ? f.from_value : 0,
        toValue: typeof f.to_value === 'number' ? f.to_value : 0,
        statusCode: f.status_code || '',
    };
};

const FALLBACK_EXCEL_NAME = 'ODOS_Approval_Dealers.xlsx';

const fileNameFromDisposition = (disposition?: string) => {
    if (!disposition) return '';
    const utf8Match = disposition.match(/filename\*\s*=\s*UTF-8''([^;]+)/i);
    if (utf8Match?.[1]) return decodeURIComponent(utf8Match[1].replace(/["']/g, '').trim());
    const fileNameMatch = disposition.match(/filename\s*=\s*("?)([^";]+)\1/i);
    if (fileNameMatch?.[2]) return fileNameMatch[2].trim();
    return '';
};

const fileNameFromUrl = (url: string) => {
    try {
        const path = new URL(url, window.location.origin).pathname;
        const name = decodeURIComponent(path.split('/').filter(Boolean).pop() || '');
        return name.includes('.') ? name : '';
    } catch {
        const name = decodeURIComponent((url.split('?')[0].split('/').pop() || '').trim());
        return name.includes('.') ? name : '';
    }
};

const fileNameFromJson = (json: any, fileUrl = '') =>
    json?.fileName ||
    json?.file_name ||
    json?.filename ||
    json?.data?.fileName ||
    json?.data?.file_name ||
    json?.data?.filename ||
    fileNameFromUrl(fileUrl) ||
    '';

const triggerFileDownload = (href: string, fileName: string) => {
    const link = document.createElement('a');
    link.href = href;
    if (fileName) link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
};

const downloadExcelFromResponse = async (response: any, fallbackName: string) => {
    const headers = response?.headers || {};
    const headerFileName = fileNameFromDisposition(
        headers['content-disposition'] || headers['Content-Disposition'] || ''
    );
    const payload = response?.data ?? response;

    if (payload && !(payload instanceof Blob) && typeof payload === 'object') {
        if (payload?.success === false) {
            commonErrorToast(payload?.message || 'Failed to export Excel');
            return false;
        }
        const fileUrl =
            (typeof payload?.data === 'string' && payload.data) ||
            payload?.data?.full_url ||
            payload?.data?.fileUrl ||
            payload?.data?.file_url ||
            payload?.full_url ||
            payload?.fileUrl ||
            payload?.file_url ||
            '';
        if (!fileUrl) {
            commonErrorToast(payload?.message || 'Failed to export Excel');
            return false;
        }
        triggerFileDownload(fileUrl, headerFileName || fileNameFromJson(payload, fileUrl) || fallbackName);
        return true;
    }

    const blob: Blob = payload instanceof Blob
        ? payload
        : new Blob([payload], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });

    if (blob.size === 0) {
        commonErrorToast('No data found to export');
        return false;
    }

    if (blob.type && blob.type.includes('application/json')) {
        const json = JSON.parse(await blob.text());
        if (json?.success === false) {
            commonErrorToast(json?.message || 'Failed to export Excel');
            return false;
        }
        const fileUrl =
            (typeof json?.data === 'string' && json.data) ||
            json?.data?.full_url ||
            json?.data?.fileUrl ||
            json?.data?.file_url ||
            json?.full_url ||
            json?.fileUrl ||
            json?.file_url ||
            '';
        if (!fileUrl) {
            commonErrorToast(json?.message || 'Failed to export Excel');
            return false;
        }
        triggerFileDownload(fileUrl, headerFileName || fileNameFromJson(json, fileUrl) || fallbackName);
        return true;
    }

    const objectUrl = window.URL.createObjectURL(blob);
    triggerFileDownload(objectUrl, headerFileName || fallbackName);
    window.URL.revokeObjectURL(objectUrl);
    return true;
};

const LegalCaseApprovalListScreen = () => {
    const [data, setData] = useState<LegalDealerRow[]>([]);
    const [loading, setLoading] = useState(false);
    const [filterOpen, setFilterOpen] = useState(false);
    const [reviewRow, setReviewRow] = useState<LegalDealerRow | null>(null);
    const [reviewHoAction, setReviewHoAction] = useState('');
    const [reviewReason, setReviewReason] = useState('');
    const [filters, setFilters] = useState<FilterState>(defaultFilters);
    const [defaults, setDefaults] = useState({ year: '', month: '' });

    const [regionOptions, setRegionOptions] = useState<SelectOption[]>([SELECT_PLACEHOLDER]);
    const [depotOptions, setDepotOptions] = useState<SelectOption[]>([SELECT_PLACEHOLDER]);
    const [territoryOptions, setTerritoryOptions] = useState<SelectOption[]>([ALL_OPTION]);
    const [sblOptions, setSblOptions] = useState<SelectOption[]>([{ value: 'ALL', label: 'ALL' }]);
    const [monthOptions, setMonthOptions] = useState<SelectOption[]>([]);
    const [yearOptions, setYearOptions] = useState<SelectOption[]>([]);
    const [statusOptions, setStatusOptions] = useState<SelectOption[]>([{ value: 'ALL', label: 'All Status' }]);
    const [asmActionOptions, setAsmActionOptions] = useState<SelectOption[]>([SELECT_PLACEHOLDER]);
    const [hoActionOptions, setHoActionOptions] = useState<SelectOption[]>([SELECT_PLACEHOLDER]);

    const setFilter = (patch: Partial<FilterState>) => setFilters((prev) => ({ ...prev, ...patch }));

    const applyMasters = (response: any, updateDefaults: boolean) => {
        const nextRegionOptions = toOptions(response?.regions);
        const nextDepotOptions = toOptions(response?.depots);
        const nextSblOptions = toOptions(response?.dealerCategories);
        const nextMonthOptions = toOptions(response?.months);
        const nextYearOptions = toOptions(response?.years);
        const nextStatusOptions = toOptions(response?.legalStatuses);
        const nextAsmOptions = toOptions(response?.depotLegalActions);
        const nextHoOptions = toOptions(response?.hoLegalActions);

        setRegionOptions(nextRegionOptions.length ? nextRegionOptions : [SELECT_PLACEHOLDER]);
        setDepotOptions(nextDepotOptions.length ? nextDepotOptions : [SELECT_PLACEHOLDER]);
        setSblOptions(nextSblOptions.length ? nextSblOptions : [{ value: 'ALL', label: 'ALL' }]);
        setMonthOptions(nextMonthOptions);
        setYearOptions(nextYearOptions);
        setStatusOptions(nextStatusOptions.length ? nextStatusOptions : [{ value: 'ALL', label: 'All Status' }]);
        setAsmActionOptions(nextAsmOptions.length ? nextAsmOptions : [SELECT_PLACEHOLDER]);
        setHoActionOptions(nextHoOptions.length ? nextHoOptions : [SELECT_PLACEHOLDER]);

        if (updateDefaults) {
            setDefaults({
                year: response?.defaultYear || nextYearOptions[0]?.value || '',
                month: response?.defaultMonth || nextMonthOptions[0]?.value || '',
            });
        }
    };

    const GetDealerListData = async (override?: FilterState) => {
        const f = override ?? filters;
        setLoading(true);
        try {
            const response: any = await GetODOSApprovalDealers(buildDealerPayload(f));
            if (response?.success === false) {
                setData([]);
                if (response?.message) commonErrorToast(response.message);
                return;
            }
            setData(extractDealerRows(response));
        } catch {
            setData([]);
            commonErrorToast('Failed to load Legal Case Approval list');
        } finally {
            setLoading(false);
        }
    };

    const GetMastersData = async (region: string, options?: { applyDefaultFilters?: boolean; search?: boolean }) => {
        setLoading(true);
        try {
            const response: any = await GetODOSApprovalMasters({ region: region || '' });
            if (response?.success === false) {
                if (response?.message) commonErrorToast(response.message);
                return;
            }
            const payload = response?.data ?? response;
            applyMasters(payload, !!options?.applyDefaultFilters);

            if (options?.applyDefaultFilters) {
                setTerritoryOptions([ALL_OPTION]);
                const nextFilters: FilterState = {
                    ...defaultFilters(),
                    region: region || '',
                    sbl: payload?.dealerCategories?.[0]?.code || 'ALL',
                    month: payload?.defaultMonth || '',
                    year: payload?.defaultYear || '',
                    status_code: payload?.legalStatuses?.[0]?.code || 'ALL',
                };
                setFilters(nextFilters);
                if (options.search) {
                    await GetDealerListData(nextFilters);
                    return;
                }
            } else {
                setFilter({ depot: '', terr: '' });
                setTerritoryOptions([ALL_OPTION]);
            }
        } catch {
            commonErrorToast('Failed to load filter masters');
        } finally {
            setLoading(false);
        }
    };

    const handleSearch = (e: any) => {
        e.preventDefault();
        GetDealerListData();
    };

    const handleExportExcel = async () => {
        setLoading(true);
        try {
            const response: any = await GetODOSApprovalDealersExcel(buildDealerPayload(filters));
            await downloadExcelFromResponse(response, FALLBACK_EXCEL_NAME);
        } catch {
            commonErrorToast('Failed to export Excel');
        } finally {
            setLoading(false);
        }
    };

    const handleDealerBillToExcel = useCallback(async (row: LegalDealerRow) => {
        const dealerCode = String(row.dlr_dealer_code || '').trim();
        if (!dealerCode) {
            commonErrorToast('Dealer code not found');
            return;
        }
        setLoading(true);
        try {
            const response: any = await GetODOSReceivableBillToExcel({
                dealerCode,
                dealerCodeSnake: '',
                dlrDealerCode: '',
            });
            await downloadExcelFromResponse(response, `ODOS_Receivable_BillTo_${dealerCode}.xlsx`);
        } catch {
            commonErrorToast('Failed to download dealer Excel');
        } finally {
            setLoading(false);
        }
    }, []);

    const handleDownloadDemandNotice = useCallback(async (row: LegalDealerRow) => {
        const legalId = String(row.legal_id ?? '').trim();
        const dealerCode = String(row.dlr_dealer_code || '').trim();
        if (!legalId || !dealerCode) {
            commonErrorToast('Legal ID or dealer code not found');
            return;
        }
        setLoading(true);
        try {
            const response: any = await DownloadODOSDemandNotice({
                legalId,
                dealerCode,
                noticeId: String(row.noticeId ?? row.notice_id ?? ''),
                categoryCode: String(row.categoryCode || row.category_code || '01'),
            });
            const payload = response?.download_url || response?.fileName ? response : (response?.data ?? response);
            if (payload?.success === false) {
                commonErrorToast(payload?.message || 'Failed to download demand notice');
                return;
            }
            const firstDoc = Array.isArray(payload?.documentList) ? payload.documentList[0] : null;
            const fileUrl = payload?.download_url || firstDoc?.download_url || '';
            if (!fileUrl) {
                commonErrorToast(payload?.message || 'Demand notice file not found');
                return;
            }
            window.open(fileUrl, '_blank', 'noopener,noreferrer');
        } catch {
            commonErrorToast('Failed to download demand notice');
        } finally {
            setLoading(false);
        }
    }, []);

    const handleReset = () => {
        const resetValues: FilterState = {
            ...defaultFilters(),
            year: defaults.year,
            month: defaults.month,
            sbl: sblOptions[0]?.value || 'ALL',
            status_code: statusOptions[0]?.value || 'ALL',
        };
        setFilters(resetValues);
        setTerritoryOptions([ALL_OPTION]);
        GetMastersData('', { applyDefaultFilters: true, search: true });
    };

    const GetTerritoryData = async (depot: string) => {
        if (isAllDepot(depot)) {
            setTerritoryOptions([ALL_OPTION]);
            return;
        }
        setLoading(true);
        try {
            const response: any = await GetApplicableTerritory({ depot_code: depot });
            if (response?.success === false) {
                setTerritoryOptions([ALL_OPTION]);
                if (response?.message) commonErrorToast(response.message);
                return;
            }
            const options = extractTerritoryOptions(response).filter(
                (item) => item.value && item.value.toUpperCase() !== 'ALL' && item.label.toUpperCase() !== 'ALL'
            );
            setTerritoryOptions([ALL_OPTION, ...options]);
        } catch {
            setTerritoryOptions([ALL_OPTION]);
            commonErrorToast('Failed to load territories');
        } finally {
            setLoading(false);
        }
    };

    const reviewHoOptions = useMemo(
        () => hoActionOptions.filter((o) => o.value === 'Y' || o.value === 'N'),
        [hoActionOptions]
    );

    const openReviewModal = useCallback((row: LegalDealerRow) => {
        const hoAction = row.notice_yn_ho === 'N' ? 'N' : 'Y';
        setReviewRow(row);
        setReviewHoAction(hoAction);
        setReviewReason(hoAction === 'N' ? (row.notice_desc_ho || row.notice_desc || '') : '');
    }, []);

    const closeReviewModal = () => {
        setReviewRow(null);
        setReviewHoAction('');
        setReviewReason('');
    };

    const handleConfirmUpdate = async () => {
        if (!reviewRow) return;
        setLoading(true);
        try {
            const response: any = await SaveODOSLegalAction({
                legalId: Number(reviewRow.legal_id || 0),
                legalByno: Number(String(reviewRow.legal_byno ?? '').trim() || 0),
                noticeYn: reviewHoAction || '',
                noticeDesc: reviewHoAction === 'N' ? reviewReason.trim() : '',
            });
            if (response?.success === false) {
                commonErrorToast(response?.message || 'Failed to update Legal Action (HO)');
                return;
            }
            commonSuccessToast(response?.message || 'Legal Action (HO) updated');
            closeReviewModal();
            await GetDealerListData();
        } catch {
            commonErrorToast('Failed to update Legal Action (HO)');
        } finally {
            setLoading(false);
        }
    };

    const handleReviewSave = async () => {
        if (!reviewRow) return;
        if (reviewHoAction === 'N' && !reviewReason.trim()) {
            commonErrorToast('Please enter a reason');
            return;
        }
        const result = await Swal.fire({
            title: 'Confirm submission',
            text: 'Are you sure you want to approve this case and update the legal action (HO) status?',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Yes, update',
            cancelButtonText: 'Cancel',
            confirmButtonColor: '#22c55e',
            cancelButtonColor: '#ffffff',
            reverseButtons: false,
            buttonsStyling: true,
            customClass: {
                cancelButton: '!text-gray-700 !border !border-gray-300 !shadow-none',
                confirmButton: '!rounded-full',
                popup: 'rounded-2xl',
            },
        });
        if (result.isConfirmed) {
            await handleConfirmUpdate();
        }
    };

    const columns = useMemo<MRT_ColumnDef<LegalDealerRow>[]>(
        () => [
            {
                accessorKey: 'region',
                header: 'Region Name',
                size: 70,
                minSize: 60,
            },
            {
                accessorKey: 'depot_name',
                header: 'Depot Details',
                size: 100,
                minSize: 80,
                Cell: ({ row }) => <DetailCell title={row.original.depot_name} />,
            },
            {
                accessorKey: 'dlr_dealer_name',
                header: 'Dealer Details',
                size: 160,
                minSize: 140,
                Cell: ({ row }) => (
                    <div className="flex items-center gap-1 overflow-visible">
                        <button
                            type="button"
                            title="Download receivable bill-to Excel"
                            className="inline-flex h-4 w-4 shrink-0 items-center justify-center text-green-600 hover:text-green-800"
                            onClick={(e) => {
                                e.stopPropagation();
                                handleDealerBillToExcel(row.original);
                            }}
                        >
                            <RiFileExcel2Fill size={13} />
                        </button>
                        <span className="min-w-0 text-[11px] text-gray-800 break-words">{row.original.dlr_dealer_name || '-'}</span>
                    </div>
                ),
            },
            {
                accessorKey: 'terr_name',
                header: 'Territory Details',
                size: 100,
                minSize: 80,
                Cell: ({ row }) => <DetailCell title={row.original.terr_name} />,
            },
            {
                accessorKey: 'os_amt',
                header: 'Outstanding Amount',
                size: 85,
                minSize: 70,
                Cell: ({ row }) => (
                    <span className="text-[11px] break-words">{formatAmount(row.original.os_amt)}</span>
                ),
            },
            {
                accessorKey: 'odos_amount',
                header: 'ODOS Amount',
                size: 75,
                minSize: 65,
                Cell: ({ cell }) => <span className="text-[11px] break-words">{formatAmount(cell.getValue<number>())}</span>,
            },
            {
                accessorKey: 'current_odos',
                header: 'Current ODOS',
                size: 75,
                minSize: 65,
                Cell: ({ cell }) => <span className="text-[11px] break-words">{formatAmount(cell.getValue<number>())}</span>,
            },
            {
                id: 'adjustment',
                header: 'Adjustment',
                size: 70,
                minSize: 60,
                Cell: ({ row }) => {
                    const adjustment = Number(row.original.odos_amount || 0) - Number(row.original.current_odos || 0);
                    return <span className="text-[11px] break-words">{formatAmount(adjustment)}</span>;
                },
            },
            {
                accessorKey: 'tsi_visit_count',
                header: 'TSI Visits',
                size: 60,
                minSize: 50,
                Cell: ({ row }) => (
                    <span className="text-[11px]">{row.original.tsi_visit_count ?? 0}</span>
                ),
            },
            {
                accessorKey: 'current_status',
                header: 'Current Status',
                size: 80,
                minSize: 70,
                Cell: ({ row }) => (
                    <span className="text-[11px]">{row.original.current_status || row.original.legal_status || '-'}</span>
                ),
            },
            {
                id: 'action',
                header: 'Action',
                size: 90,
                minSize: 80,
                enableSorting: false,
                Cell: ({ row }) => (
                    <div className="flex items-center gap-1.5 overflow-visible">
                        <button
                            type="button"
                            className="inline-flex items-center border border-gray-300 rounded px-1.5 py-0.5 text-[11px] text-gray-700 hover:bg-gray-50"
                            onClick={() => openReviewModal(row.original)}
                        >
                            View
                        </button>
                        <button
                            type="button"
                            title="Download demand notice"
                            className="inline-flex h-4 w-4 shrink-0 items-center justify-center text-green-600 hover:text-green-800"
                            onClick={(e) => {
                                e.stopPropagation();
                                handleDownloadDemandNotice(row.original);
                            }}
                        >
                            <FiDownload size={13} />
                        </button>
                    </div>
                ),
            },
        ],
        [openReviewModal, handleDealerBillToExcel, handleDownloadDemandNotice]
    );

    const table = useMantineReactTable({
        columns,
        data,
        layoutMode: 'grid',
        enableColumnResizing: false,
        enableStickyHeader: true,
        enableTopToolbar: false,
        enableSorting: false,
        enableColumnActions: false,
        mantineTableProps: {
            style: {
                width: '100%',
                tableLayout: 'fixed',
                fontSize: '11px',
            },
        },
        mantineTableHeadCellProps: {
            style: {
                fontSize: '11px',
                padding: '4px 6px',
                whiteSpace: 'normal',
                lineHeight: 1.2,
                fontWeight: 600,
            },
        },
        mantineTableBodyCellProps: ({ column }) => ({
            style: {
                fontSize: '11px',
                padding: '4px 6px',
                whiteSpace: 'normal',
                lineHeight: 1.25,
                wordBreak: 'break-word',
                overflow: column.id === 'dlr_dealer_name' || column.id === 'action' ? 'visible' : undefined,
            },
        }),
        mantineTableContainerProps: {
            style: {
                overflowX: 'auto',
                overflowY: 'auto',
                maxHeight: '24rem',
                width: '100%',
            },
        },
    });

    useEffect(() => {
        GetMastersData('', { applyDefaultFilters: true, search: true });
    }, []);

    return (
        <>
            <div className="page-titlebar flex items-center justify-between bg-white px-4 py-1">
                <h5 className="text-lg font-semibold dark:text-white-light">Legal Case Approval</h5>
            </div>

            <div className={`mb-2 rounded-lg border border-blue-200 bg-white ${filterOpen ? 'overflow-visible' : 'overflow-hidden'}`}>
                <button
                    type="button"
                    className="flex w-full items-center justify-between bg-[#d9e8ff] px-4 py-2 text-sm font-semibold text-gray-700"
                    onClick={() => setFilterOpen((prev) => !prev)}
                >
                    <span>Filter</span>
                    <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        className={filterOpen ? 'rotate-180' : ''}
                    >
                        <path d="M19 9L12 15L5 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"></path>
                    </svg>
                </button>
                <AnimateHeight
                    duration={300}
                    height={filterOpen ? 'auto' : 0}
                    style={filterOpen ? { overflow: 'visible' } : undefined}
                >
                    <div className="space-y-3 px-4 py-3">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                            <div className="min-w-0">
                                <label className="mb-1 block text-xs font-medium text-gray-600">Region:</label>
                                <Select
                                    isSearchable={true}
                                    {...SELECT_MENU_PROPS}
                                    value={optionValue(regionOptions, filters.region)}
                                    options={regionOptions}
                                    onChange={(event) => {
                                        const region = event?.value ?? '';
                                        setFilter({ region, depot: '', terr: '' });
                                        setTerritoryOptions([ALL_OPTION]);
                                        GetMastersData(region);
                                    }}
                                />
                            </div>
                            <div className="min-w-0">
                                <label className="mb-1 block text-xs font-medium text-gray-600">Depot:</label>
                                <Select
                                    isSearchable={true}
                                    {...SELECT_MENU_PROPS}
                                    value={optionValue(depotOptions, filters.depot)}
                                    options={depotOptions}
                                    onChange={(event) => {
                                        const depot = event?.value ?? '';
                                        setFilter({ depot, terr: '' });
                                        GetTerritoryData(depot);
                                    }}
                                />
                            </div>
                            <div className="min-w-0">
                                <label className="mb-1 block text-xs font-medium text-gray-600">Territory:</label>
                                <Select
                                    isSearchable={true}
                                    {...SELECT_MENU_PROPS}
                                    value={optionValue(territoryOptions, filters.terr)}
                                    options={territoryOptions}
                                    onChange={(event) => setFilter({ terr: event?.value ?? '' })}
                                />
                            </div>
                            <div className="min-w-0">
                                <label className="mb-1 block text-xs font-medium text-gray-600">Business Line:</label>
                                <Select
                                    isSearchable={true}
                                    {...SELECT_MENU_PROPS}
                                    value={optionValue(sblOptions, filters.sbl)}
                                    options={sblOptions}
                                    onChange={(event) => setFilter({ sbl: event?.value ?? '' })}
                                />
                            </div>
                            <div className="min-w-0">
                                <label className="mb-1 block text-xs font-medium text-gray-600">Month:</label>
                                <Select
                                    isSearchable={true}
                                    {...SELECT_MENU_PROPS}
                                    value={optionValue(monthOptions, filters.month)}
                                    options={monthOptions}
                                    onChange={(event) => setFilter({ month: event?.value ?? '' })}
                                />
                            </div>
                            <div className="min-w-0">
                                <label className="mb-1 block text-xs font-medium text-gray-600">Year:</label>
                                <Select
                                    isSearchable={true}
                                    {...SELECT_MENU_PROPS}
                                    value={optionValue(yearOptions, filters.year)}
                                    options={yearOptions}
                                    onChange={(event) => setFilter({ year: event?.value ?? '' })}
                                />
                            </div>
                            <div className="min-w-0">
                                <label className="mb-1 block text-xs font-medium text-gray-600">Search Dealer:</label>
                                <input
                                    type="text"
                                    name="dealerSearch"
                                    autoComplete="off"
                                    placeholder="Dealer name or code..."
                                    className="form-input h-[38px] w-full rounded border text-sm"
                                    value={filters.dealerSearch}
                                    onChange={(e) => setFilter({ dealerSearch: e.target.value })}
                                />
                            </div>
                            <div className="min-w-0">
                                <label className="mb-1 block text-xs font-medium text-gray-600">Status:</label>
                                <Select
                                    isSearchable={true}
                                    {...SELECT_MENU_PROPS}
                                    value={optionValue(statusOptions, filters.status_code)}
                                    options={statusOptions}
                                    onChange={(event) => setFilter({ status_code: event?.value ?? '' })}
                                />
                            </div>
                            <div className="min-w-0">
                                <label className="mb-1 block text-xs font-medium text-gray-600">Legal Action (ASM):</label>
                                <Select
                                    isSearchable={true}
                                    {...SELECT_MENU_PROPS}
                                    value={optionValue(asmActionOptions, filters.notice_yn)}
                                    options={asmActionOptions}
                                    onChange={(event) => setFilter({ notice_yn: event?.value ?? '' })}
                                />
                            </div>
                            <div className="min-w-0">
                                <label className="mb-1 block text-xs font-medium text-gray-600">Legal Action (HO):</label>
                                <Select
                                    isSearchable={true}
                                    {...SELECT_MENU_PROPS}
                                    value={optionValue(hoActionOptions, filters.notice_yn_ho)}
                                    options={hoActionOptions}
                                    onChange={(event) => setFilter({ notice_yn_ho: event?.value ?? '' })}
                                />
                            </div>
                            <div className="min-w-0">
                                <label className="mb-1 block text-xs font-medium text-gray-600">Min Amount (Rs.):</label>
                                <input
                                    type="number"
                                    min={0}
                                    step="any"
                                    inputMode="decimal"
                                    autoComplete="off"
                                    placeholder="Min Amount (Rs.)"
                                    className="form-input h-[38px] w-full rounded border text-sm"
                                    value={filters.from_value}
                                    onChange={(e) => {
                                        const value = e.target.value;
                                        setFilter({ from_value: value === '' ? '' : Number(value) });
                                    }}
                                />
                            </div>
                            <div className="min-w-0">
                                <label className="mb-1 block text-xs font-medium text-gray-600">Max Amount (Rs.):</label>
                                <input
                                    type="number"
                                    min={0}
                                    step="any"
                                    inputMode="decimal"
                                    autoComplete="off"
                                    placeholder="Max Amount (Rs.)"
                                    className="form-input h-[38px] w-full rounded border text-sm"
                                    value={filters.to_value}
                                    onChange={(e) => {
                                        const value = e.target.value;
                                        setFilter({ to_value: value === '' ? '' : Number(value) });
                                    }}
                                />
                            </div>
                            <div className="flex min-w-0 items-end gap-2 pb-0.5">
                                <button
                                    type="button"
                                    className="h-[38px] rounded border border-gray-300 bg-white px-4 text-xs text-gray-700 hover:bg-gray-50"
                                    onClick={handleReset}
                                >
                                    Reset
                                </button>
                                <button
                                    type="button"
                                    className="h-[38px] rounded bg-blue-500 px-4 text-xs text-white hover:bg-blue-600"
                                    onClick={handleSearch}
                                >
                                    Search
                                </button>
                                <button
                                    type="button"
                                    className="inline-flex h-[38px] items-center gap-1 rounded bg-green-600 px-3 text-xs text-white hover:bg-green-700"
                                    onClick={handleExportExcel}
                                >
                                    <RiFileExcel2Fill className="text-sm" />
                                    <span>Export</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </AnimateHeight>
            </div>

            <div className="mb-2 p-pl-table-item">
                <MantineReactTable table={table} />
            </div>

            {reviewRow && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40 px-4">
                    <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
                        <div className="mb-5 flex items-start gap-3">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                                <FiPaperclip size={16} />
                            </div>
                            <div>
                                <h5 className="text-base font-semibold text-gray-800">Review Legal Action (HO)</h5>
                                <p className="mt-0.5 text-sm text-gray-500">{reviewRow.dlr_dealer_name}</p>
                            </div>
                        </div>
                        <div className="mb-6">
                            <label className="mb-1.5 block text-sm text-gray-600">Legal Action (HO)</label>
                            <Select
                                className="text-sm"
                                isSearchable={false}
                                {...SELECT_MENU_PROPS}
                                value={optionValue(
                                    reviewHoOptions.length ? reviewHoOptions : [
                                        { value: 'Y', label: 'Yes' },
                                        { value: 'N', label: 'No' },
                                    ],
                                    reviewHoAction
                                )}
                                options={
                                    reviewHoOptions.length
                                        ? reviewHoOptions
                                        : [
                                              { value: 'Y', label: 'Yes' },
                                              { value: 'N', label: 'No' },
                                          ]
                                }
                                onChange={(event) => {
                                    const value = event?.value ?? '';
                                    setReviewHoAction(value);
                                    if (value !== 'N') setReviewReason('');
                                }}
                            />
                        </div>
                        {reviewHoAction === 'N' && (
                            <div className="mb-6">
                                <label className="mb-1.5 block text-sm text-gray-600">Reason</label>
                                <textarea
                                    className="form-input min-h-[88px] w-full rounded border px-3 py-2 text-sm"
                                    placeholder="Enter reason"
                                    value={reviewReason}
                                    onChange={(e) => setReviewReason(e.target.value)}
                                />
                            </div>
                        )}
                        <div className="flex items-center justify-center gap-3">
                            <button
                                type="button"
                                className="rounded-full bg-green-500 px-8 py-2 text-sm font-medium text-white hover:bg-green-600"
                                onClick={handleReviewSave}
                            >
                                Save
                            </button>
                            <button
                                type="button"
                                className="rounded-full border border-gray-300 bg-white px-8 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                                onClick={closeReviewModal}
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {loading && (
                <div className="fixed inset-0 z-[220] flex items-center justify-center bg-white bg-opacity-75">
                    <div role="status" className="animate-spin">
                        <svg aria-hidden="true" className="h-8 w-8 fill-blue-600 text-gray-200" viewBox="0 0 100 101" fill="none">
                            <path d="M100 50.5908C100 78.2051 77.6142 100.591 50 100.591C22.3858 100.591 0 78.2051 0 50.5908C0 22.9766 22.3858 0.59082 50 0.59082C77.6142 0.59082 100 22.9766 100 50.5908ZM9.08144 50.5908C9.08144 73.1895 27.4013 91.5094 50 91.5094C72.5987 91.5094 90.9186 73.1895 90.9186 50.5908C90.9186 27.9921 72.5987 9.67226 50 9.67226C27.4013 9.67226 9.08144 27.9921 9.08144 50.5908Z" />
                            <path
                                d="M93.9676 39.0409C96.393 38.4038 97.8624 35.9116 97.0079 33.5539C95.2932 28.8227 92.871 24.3692 89.8167 20.348C85.8452 15.1192 80.8826 10.7238 75.2124 7.41289C69.5422 4.10194 63.2754 1.94025 56.7698 1.05124C51.7666 0.367541 46.6976 0.446843 41.7345 1.27873C39.2613 1.69328 37.813 4.19778 38.4501 6.62326C39.0873 9.04874 41.5694 10.4717 44.0505 10.1071C47.8511 9.54855 51.7191 9.52689 55.5402 10.0491C60.8642 10.7766 65.9928 12.5457 70.6331 15.2552C75.2735 17.9648 79.3347 21.5619 82.5849 25.841C84.9175 28.9121 86.7997 32.2913 88.1811 35.8758C89.083 38.2158 91.5421 39.6781 93.9676 39.0409Z"
                                fill="currentFill"
                            />
                        </svg>
                        <span className="sr-only text-white">Please Wait...</span>
                    </div>
                </div>
            )}
        </>
    );
};

export default LegalCaseApprovalListScreen;
