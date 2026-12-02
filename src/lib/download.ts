import { AxiosResponse } from 'axios';
import { ensureI18nInitialized } from '@/lib/i18n/config';

/**
 * Extracts a filename from the Content-Disposition HTTP response header.
 * Supports standard filename="..." and RFC 5987 filename*=UTF-8''... encoding.
 */
function extractFilenameFromHeader(
  contentDisposition?: string | null,
  fallbackFilename?: string
): string {
  const i18n = ensureI18nInitialized();
  const resolvedFallback = fallbackFilename || i18n.t('download.defaultFilename');
  if (!contentDisposition) return resolvedFallback;

  // 1. Try RFC 5987 syntax: filename*=UTF-8''encoded_filename
  const rfcMatch = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i);
  if (rfcMatch && rfcMatch[1]) {
    try {
      return decodeURIComponent(rfcMatch[1].trim());
    } catch {
      // Fallback if decoding fails
    }
  }

  // 2. Try standard syntax: filename="clean_filename.ext" or filename=clean_filename.ext
  const standardMatch = contentDisposition.match(/filename=["']?([^"';]+)["']?/i);
  if (standardMatch && standardMatch[1]) {
    return standardMatch[1].trim();
  }

  return resolvedFallback;
}

/**
 * Safely triggers a file download in the browser from an Axios blob response.
 * Handles Content-Disposition filename extraction, error blob parsing, and memory URL revocation.
 */
export async function downloadBlobResponse(
  response: AxiosResponse,
  fallbackFilename: string
): Promise<string> {
  const i18n = ensureI18nInitialized();
  const data = response.data;
  const processFailedMessage = i18n.t('download.processFailed');

  // Handle cases where the backend returned a JSON error response packed inside a Blob
  if (data instanceof Blob && data.type.includes('application/json')) {
    const errorText = await data.text();
    try {
      const errorJson = JSON.parse(errorText);
      throw new Error(errorJson.message || processFailedMessage);
    } catch (parseErr) {
      if (parseErr instanceof Error && parseErr.message !== processFailedMessage) {
        throw new Error(errorText || processFailedMessage);
      }
      throw parseErr;
    }
  }

  // Extract filename
  const contentDisposition =
    response.headers['content-disposition'] ||
    (typeof response.headers.get === 'function' ? response.headers.get('content-disposition') : null);

  const filename = extractFilenameFromHeader(contentDisposition, fallbackFilename);

  // Create Blob and trigger download
  const blob = data instanceof Blob ? data : new Blob([data]);
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement('a');

  anchor.href = url;
  anchor.setAttribute('download', filename);
  anchor.style.display = 'none';
  document.body.appendChild(anchor);

  anchor.click();

  // Safely clean up DOM and memory object URL
  document.body.removeChild(anchor);
  setTimeout(() => {
    window.URL.revokeObjectURL(url);
  }, 1000);

  return filename;
}

/**
 * Parses an Axios error where responseType was 'blob', extracting the underlying JSON error message.
 */
export async function parseBlobErrorMessage(
  error: any,
  fallbackMessage?: string
): Promise<string> {
  const i18n = ensureI18nInitialized();
  const resolvedFallback = fallbackMessage ?? i18n.t('download.downloadError');
  if (!error) return resolvedFallback;

  const responseData = error.response?.data;

  // If response data is a Blob (common when responseType: 'blob' encounters 4xx/5xx status)
  if (responseData instanceof Blob) {
    try {
      const text = await responseData.text();
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed.message === 'string') {
        return parsed.message;
      }
      if (parsed && typeof parsed.error === 'string') {
        return parsed.error;
      }
    } catch {
      // Fall through if blob is not JSON
    }
  }

  if (error.response?.data?.message) {
    return error.response.data.message;
  }

  if (error.message && typeof error.message === 'string') {
    return error.message;
  }

  return resolvedFallback;
}
