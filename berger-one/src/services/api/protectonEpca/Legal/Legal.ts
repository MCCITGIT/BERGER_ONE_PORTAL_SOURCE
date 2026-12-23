import { HTTP_GET, HTTP_POST, HTTP_POST_BLOB } from '../../../../helper/ApiCall';
import { ENDPOINTS } from '../../../../helper/EndPoints';

export type ODOSApprovalDealersPayload = {
    year: string;
    month: string;
    region: string;
    depot: string;
    terr: string;
    dealerCode: string;
    dealerName: string;
    sbl: string;
    noticeYn: string;
    noticeYnHo: string;
    fromValue: number;
    toValue: number;
    statusCode: string;
};

export function GetLegalOutStandingApprovalList<P, G>(data): Promise<G> {
    return HTTP_POST<P, G>(data, ENDPOINTS.GetLegalOutStandingApprovalList) as Promise<G>;
}

export function LegalCaseApprovalAsmReport<P, G>(data): Promise<G> {
    return HTTP_POST<P, G>(data, ENDPOINTS.LegalCaseApprovalAsmReport) as Promise<G>;
}

export function GetODOSApprovalMasters<P, G>(data: { region: string }): Promise<G> {
    return HTTP_GET<P, G>(data, ENDPOINTS.GetODOSApprovalMasters) as Promise<G>;
}

export function GetODOSApprovalDealers<P, G>(data: ODOSApprovalDealersPayload): Promise<G> {
    return HTTP_POST<P, G>(data, ENDPOINTS.GetODOSApprovalDealers) as Promise<G>;
}

export function GetODOSApprovalDealersExcel(data: ODOSApprovalDealersPayload): Promise<any> {
    return HTTP_POST_BLOB(data, ENDPOINTS.GetODOSApprovalDealersExcel);
}

export function GetODOSReceivableBillToExcel(data: {
    dealerCode: string;
    dealerCodeSnake: string;
    dlrDealerCode: string;
}): Promise<any> {
    return HTTP_POST_BLOB(data, ENDPOINTS.GetODOSReceivableBillToExcel);
}

export function DownloadODOSDemandNotice<P, G>(data: {
    legalId: string;
    dealerCode: string;
    noticeId: string;
    categoryCode: string;
}): Promise<G> {
    return HTTP_POST<P, G>(data, ENDPOINTS.DownloadODOSDemandNotice) as Promise<G>;
}

export function GetApplicableTerritory<P, G>(data: { depot_code: string }): Promise<G> {
    return HTTP_GET<P, G>(data, ENDPOINTS.GetApplicableTerritory) as Promise<G>;
}

export function SaveODOSLegalAction<P, G>(data: {
    legalId: number;
    legalByno: number;
    noticeYn: string;
    noticeDesc: string;
}): Promise<G> {
    return HTTP_POST<P, G>(data, ENDPOINTS.SaveODOSLegalAction) as Promise<G>;
}
