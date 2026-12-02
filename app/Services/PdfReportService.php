<?php

namespace App\Services;

use App\Models\WorkReport;
use Carbon\Carbon;

class PdfReportService
{
    protected float $pageWidth = 595.28; // A4 width in pt
    protected float $pageHeight = 841.89; // A4 height in pt
    protected float $marginLeft = 45.0;
    protected float $marginRight = 45.0;
    protected float $marginTop = 60.0;
    protected float $marginBottom = 60.0;
    protected float $contentWidth;

    protected array $pages = []; // Array of stream content per page
    protected int $currentPageIndex = -1;
    protected float $currentY = 0.0;

    public function __construct()
    {
        $this->contentWidth = $this->pageWidth - $this->marginLeft - $this->marginRight;
    }

    /**
     * Generate an authoritative, publication-quality A4 PDF binary for a WorkReport.
     */
    public function generate(WorkReport $report): string
    {
        // Reset internal state
        $this->pages = [];
        $this->currentPageIndex = -1;
        $this->currentY = $this->pageHeight - $this->marginTop;

        // Ensure relations are loaded
        $report->loadMissing([
            'user:id,name,email',
            'reviewer:id,name,email',
            'project:id,title',
            'task:id,title,status',
            'reviews.reviewer:id,name,email',
        ]);

        // Start first page
        $this->startNewPage();

        // 1. Report Header & Title
        $this->renderHeaderSection($report);

        // 2. Metadata Grid (Author, Reviewer, Context, Submitted At, Status)
        $this->renderMetadataGrid($report);

        // 3. Executive Summary (if available)
        if (!empty($report->summary)) {
            $this->renderSummarySection($report->summary);
        }

        // 4. Detailed Report Body Content
        if (!empty($report->content)) {
            $this->renderContentSection($report->content);
        }

        // 5. Metrics & Key Indicators (if available)
        if (!empty($report->metrics) && is_array($report->metrics)) {
            $this->renderMetricsSection($report->metrics);
        }

        // 6. Review & Approval History (if any)
        if ($report->reviews && $report->reviews->isNotEmpty()) {
            $this->renderReviewHistorySection($report);
        }

        // 7. Sign-off / Signature Blocks
        $this->renderSignOffSection($report);

        // 8. Add running headers and footers with accurate total page count
        $totalPages = count($this->pages);
        for ($i = 0; $i < $totalPages; $i++) {
            $this->appendRunningHeaderAndFooter($i, $totalPages, $report);
        }

        // 9. Assemble into compliant PDF-1.4 binary
        return $this->buildPdfBinary();
    }

    protected function startNewPage(): void
    {
        $this->currentPageIndex++;
        $this->pages[$this->currentPageIndex] = '';
        $this->currentY = $this->pageHeight - $this->marginTop - 20; // 20pt buffer below top header
    }

    protected function checkPageBreak(float $requiredHeight): void
    {
        if ($this->currentY - $requiredHeight < $this->marginBottom + 20) {
            $this->startNewPage();
        }
    }

    protected function renderHeaderSection(WorkReport $report): void
    {
        $typeLabel = match ($report->type) {
            WorkReport::TYPE_TASK_REPORT => 'TASK WORK REPORT',
            WorkReport::TYPE_PROGRESS_REPORT => 'PROGRESS REPORT',
            WorkReport::TYPE_COMPLETION_REPORT => 'FINAL COMPLETION REPORT',
            default => 'OFFICIAL WORK REPORT',
        };

        // Type badge (pill)
        $typeWidth = $this->getStringWidth($typeLabel, 8, true) + 16;
        $this->drawRect($this->marginLeft, $this->currentY - 14, $typeWidth, 16, [0.93, 0.93, 0.93], [0.85, 0.85, 0.85], 0.5);
        $this->drawText($typeLabel, $this->marginLeft + 8, $this->currentY - 11, 'F2', 8, [0.25, 0.25, 0.25]);

        // Version badge next to type
        $versionLabel = 'v' . ($report->version ?? 1);
        $this->drawText($versionLabel, $this->marginLeft + $typeWidth + 8, $this->currentY - 11, 'F2', 8, [0.5, 0.5, 0.5]);

        $this->currentY -= 28;

        // Title (wrapped if long)
        $title = trim($report->title ?: 'Untitled Report');
        $titleLines = $this->wrapText($title, $this->contentWidth, 16, true);
        foreach ($titleLines as $line) {
            $this->checkPageBreak(24);
            $this->drawText($line, $this->marginLeft, $this->currentY, 'F2', 16, [0.08, 0.08, 0.08]);
            $this->currentY -= 22;
        }

        $this->currentY -= 8;
    }

    protected function renderMetadataGrid(WorkReport $report): void
    {
        $boxHeight = 68.0;
        $this->checkPageBreak($boxHeight + 15);

        // Box background & border
        $this->drawRect($this->marginLeft, $this->currentY - $boxHeight, $this->contentWidth, $boxHeight, [0.98, 0.98, 0.98], [0.90, 0.90, 0.90], 0.75);

        $col1X = $this->marginLeft + 12;
        $col2X = $this->marginLeft + ($this->contentWidth / 2) + 12;
        $row1Y = $this->currentY - 18;
        $row2Y = $this->currentY - 36;
        $row3Y = $this->currentY - 54;

        // Row 1: Author & Status
        $this->drawText('Author:', $col1X, $row1Y, 'F2', 8.5, [0.45, 0.45, 0.45]);
        $authorName = $report->user ? "{$report->user->name} ({$report->user->email})" : '-';
        $this->drawText($this->truncateString($authorName, 220, 8.5), $col1X + 50, $row1Y, 'F1', 8.5, [0.1, 0.1, 0.1]);

        $this->drawText('Status:', $col2X, $row1Y, 'F2', 8.5, [0.45, 0.45, 0.45]);
        $statusInfo = $this->getStatusBadgeInfo($report->status);
        $badgeText = strtoupper(str_replace('_', ' ', $report->status));
        $badgeWidth = $this->getStringWidth($badgeText, 7.5, true) + 12;
        $this->drawRect($col2X + 50, $row1Y - 3, $badgeWidth, 13, $statusInfo['bg'], $statusInfo['border'], 0.5);
        $this->drawText($badgeText, $col2X + 56, $row1Y, 'F2', 7.5, $statusInfo['text']);

        // Row 2: Reviewer & Submitted Date
        $this->drawText('Reviewer:', $col1X, $row2Y, 'F2', 8.5, [0.45, 0.45, 0.45]);
        $reviewerName = $report->reviewer ? "{$report->reviewer->name} ({$report->reviewer->email})" : 'Unassigned';
        $this->drawText($this->truncateString($reviewerName, 220, 8.5), $col1X + 50, $row2Y, 'F1', 8.5, [0.1, 0.1, 0.1]);

        $this->drawText('Submitted:', $col2X, $row2Y, 'F2', 8.5, [0.45, 0.45, 0.45]);
        $submittedDate = $report->submitted_at ? Carbon::parse($report->submitted_at)->locale('en')->translatedFormat('d M Y, H:i') : ($report->created_at ? Carbon::parse($report->created_at)->locale('en')->translatedFormat('d M Y, H:i') : '-');
        $this->drawText($submittedDate, $col2X + 50, $row2Y, 'F1', 8.5, [0.1, 0.1, 0.1]);

        // Row 3: Context & Reviewed Date
        $this->drawText('Context:', $col1X, $row3Y, 'F2', 8.5, [0.45, 0.45, 0.45]);
        $contextLabel = 'Personal Workspace';
        if ($report->project) {
            $contextLabel = 'Project: ' . $report->project->title;
        } elseif ($report->task) {
            $contextLabel = 'Task: ' . $report->task->title;
        }
        $this->drawText($this->truncateString($contextLabel, 220, 8.5), $col1X + 50, $row3Y, 'F1', 8.5, [0.1, 0.1, 0.1]);

        $this->drawText('Reviewed:', $col2X, $row3Y, 'F2', 8.5, [0.45, 0.45, 0.45]);
        $reviewedDate = $report->reviewed_at ? Carbon::parse($report->reviewed_at)->locale('en')->translatedFormat('d M Y, H:i') : '-';
        $this->drawText($reviewedDate, $col2X + 50, $row3Y, 'F1', 8.5, [0.1, 0.1, 0.1]);

        $this->currentY -= ($boxHeight + 20);
    }

    protected function renderSummarySection(string $summary): void
    {
        $this->renderSectionHeading('1. EXECUTIVE SUMMARY');

        $cleanSummary = strip_tags($summary);
        $lines = $this->wrapText($cleanSummary, $this->contentWidth - 24, 9.5, false);
        $totalHeight = (count($lines) * 14) + 16;

        $this->checkPageBreak($totalHeight + 10);

        // Box with left accent border
        $this->drawRect($this->marginLeft, $this->currentY - $totalHeight, $this->contentWidth, $totalHeight, [0.97, 0.97, 0.97], [0.92, 0.92, 0.92], 0.5);
        $this->drawRect($this->marginLeft, $this->currentY - $totalHeight, 3.5, $totalHeight, [0.2, 0.2, 0.2], null);

        $textY = $this->currentY - 14;
        foreach ($lines as $line) {
            $this->drawText($line, $this->marginLeft + 12, $textY, 'F3', 9.5, [0.2, 0.2, 0.2]);
            $textY -= 14;
        }

        $this->currentY -= ($totalHeight + 20);
    }

    protected function renderContentSection(string $rawContent): void
    {
        $this->renderSectionHeading('2. WORK DETAILS & REPORT BODY');

        // Parse content into structured blocks
        $blocks = $this->parseContentToBlocks($rawContent);

        foreach ($blocks as $block) {
            $type = $block['type'] ?? 'paragraph';
            $text = $block['text'] ?? '';

            if (empty(trim($text))) {
                continue;
            }

            if ($type === 'heading') {
                $this->checkPageBreak(30);
                $this->currentY -= 6;
                $this->drawText($text, $this->marginLeft, $this->currentY, 'F2', 11, [0.12, 0.12, 0.12]);
                $this->currentY -= 16;
            } elseif ($type === 'bullet') {
                $lines = $this->wrapText($text, $this->contentWidth - 18, 9.5, false);
                $this->checkPageBreak(count($lines) * 13 + 4);

                // Bullet point circle or dash
                $this->drawText('•', $this->marginLeft + 4, $this->currentY, 'F2', 10, [0.3, 0.3, 0.3]);
                foreach ($lines as $idx => $line) {
                    $this->drawText($line, $this->marginLeft + 16, $this->currentY, 'F1', 9.5, [0.15, 0.15, 0.15]);
                    $this->currentY -= 13;
                }
                $this->currentY -= 2;
            } elseif ($type === 'code') {
                $lines = explode("\n", $text);
                $boxHeight = (count($lines) * 12) + 12;
                $this->checkPageBreak($boxHeight + 8);

                $this->drawRect($this->marginLeft, $this->currentY - $boxHeight, $this->contentWidth, $boxHeight, [0.95, 0.95, 0.95], [0.88, 0.88, 0.88], 0.5);
                $codeY = $this->currentY - 12;
                foreach ($lines as $line) {
                    $truncatedCode = substr($line, 0, 75);
                    $this->drawText($truncatedCode, $this->marginLeft + 10, $codeY, 'F4', 8.5, [0.2, 0.2, 0.2]);
                    $codeY -= 12;
                }
                $this->currentY -= ($boxHeight + 10);
            } else {
                // Paragraph
                $lines = $this->wrapText($text, $this->contentWidth, 9.5, false);
                foreach ($lines as $line) {
                    $this->checkPageBreak(15);
                    $this->drawText($line, $this->marginLeft, $this->currentY, 'F1', 9.5, [0.15, 0.15, 0.15]);
                    $this->currentY -= 13.5;
                }
                $this->currentY -= 6; // Paragraph gap
            }
        }

        $this->currentY -= 10;
    }

    protected function renderMetricsSection(array $metrics): void
    {
        $this->renderSectionHeading('3. METRICS & PERFORMANCE INDICATORS');

        $rowHeight = 22.0;
        $totalRows = count($metrics);
        $totalHeight = ($totalRows + 1) * $rowHeight;

        $this->checkPageBreak($totalHeight + 15);

        $col1W = $this->contentWidth * 0.6;
        $col2W = $this->contentWidth * 0.4;

        // Table Header
        $this->drawRect($this->marginLeft, $this->currentY - $rowHeight, $this->contentWidth, $rowHeight, [0.15, 0.15, 0.15], null);
        $this->drawText('INDICATOR / PARAMETER', $this->marginLeft + 10, $this->currentY - 15, 'F2', 8.5, [1, 1, 1]);
        $this->drawText('ACHIEVEMENT / VALUE', $this->marginLeft + $col1W + 10, $this->currentY - 15, 'F2', 8.5, [1, 1, 1]);
        $this->currentY -= $rowHeight;

        // Table Rows
        $idx = 0;
        foreach ($metrics as $key => $val) {
            $this->checkPageBreak($rowHeight);
            $bg = ($idx % 2 === 0) ? [0.98, 0.98, 0.98] : [1, 1, 1];
            $this->drawRect($this->marginLeft, $this->currentY - $rowHeight, $this->contentWidth, $rowHeight, $bg, [0.90, 0.90, 0.90], 0.5);

            $label = ucwords(str_replace(['_', '-'], ' ', (string) $key));
            $formattedVal = is_array($val) ? json_encode($val) : (string) $val;

            $this->drawText($this->truncateString($label, $col1W - 20, 8.5), $this->marginLeft + 10, $this->currentY - 14, 'F2', 8.5, [0.2, 0.2, 0.2]);
            $this->drawText($this->truncateString($formattedVal, $col2W - 20, 8.5), $this->marginLeft + $col1W + 10, $this->currentY - 14, 'F1', 8.5, [0.1, 0.1, 0.1]);

            $this->currentY -= $rowHeight;
            $idx++;
        }

        $this->currentY -= 18;
    }

    protected function renderReviewHistorySection(WorkReport $report): void
    {
        $this->renderSectionHeading('4. REVIEW HISTORY & OFFICIAL EVALUATION');

        foreach ($report->reviews as $review) {
            $feedbackText = trim($review->feedback ?: 'No written comments provided.');
            $feedbackLines = $this->wrapText($feedbackText, $this->contentWidth - 24, 8.5, false);
            $cardHeight = 44 + (count($feedbackLines) * 12);

            $this->checkPageBreak($cardHeight + 10);

            // Review card
            $this->drawRect($this->marginLeft, $this->currentY - $cardHeight, $this->contentWidth, $cardHeight, [0.98, 0.98, 0.98], [0.88, 0.88, 0.88], 0.5);

            // Reviewer & Decision
            $revName = $review->reviewer ? $review->reviewer->name : 'Reviewer';
            $dateStr = $review->created_at ? Carbon::parse($review->created_at)->locale('en')->translatedFormat('d M Y, H:i') : '-';
            $this->drawText("Reviewer: {$revName}", $this->marginLeft + 10, $this->currentY - 15, 'F2', 8.5, [0.1, 0.1, 0.1]);
            $this->drawText($dateStr, $this->marginLeft + $this->contentWidth - 110, $this->currentY - 15, 'F1', 8, [0.5, 0.5, 0.5]);

            // Status tag
            $revStatus = strtoupper(str_replace('_', ' ', $review->status));
            $this->drawText("Decision: {$revStatus}", $this->marginLeft + 10, $this->currentY - 28, 'F2', 8, [0.3, 0.3, 0.3]);

            // Feedback lines
            $textY = $this->currentY - 40;
            foreach ($feedbackLines as $fLine) {
                $this->drawText('"' . $fLine . '"', $this->marginLeft + 14, $textY, 'F3', 8.5, [0.35, 0.35, 0.35]);
                $textY -= 12;
            }

            $this->currentY -= ($cardHeight + 10);
        }

        $this->currentY -= 10;
    }

    protected function renderSignOffSection(WorkReport $report): void
    {
        $boxHeight = 75.0;
        $this->checkPageBreak($boxHeight + 25);

        $boxWidth = ($this->contentWidth - 16) / 2;
        $box1X = $this->marginLeft;
        $box2X = $this->marginLeft + $boxWidth + 16;

        // Box 1: Author
        $this->drawRect($box1X, $this->currentY - $boxHeight, $boxWidth, $boxHeight, [0.99, 0.99, 0.99], [0.85, 0.85, 0.85], 0.5);
        $this->drawText('PREPARED BY (AUTHOR)', $box1X + 10, $this->currentY - 14, 'F2', 7.5, [0.4, 0.4, 0.4]);
        $authorName = $report->user ? $report->user->name : '-';
        $this->drawText($authorName, $box1X + 10, $this->currentY - 38, 'F2', 9, [0.1, 0.1, 0.1]);
        $subDate = $report->submitted_at ? Carbon::parse($report->submitted_at)->locale('en')->translatedFormat('d F Y') : Carbon::now()->locale('en')->translatedFormat('d F Y');
        $this->drawText("Date: {$subDate}", $box1X + 10, $this->currentY - 52, 'F1', 7.5, [0.5, 0.5, 0.5]);
        $this->drawText("[ Digitally signed ]", $box1X + 10, $this->currentY - 64, 'F3', 7, [0.6, 0.6, 0.6]);

        // Box 2: Reviewer
        $this->drawRect($box2X, $this->currentY - $boxHeight, $boxWidth, $boxHeight, [0.99, 0.99, 0.99], [0.85, 0.85, 0.85], 0.5);
        $this->drawText('REVIEWED & APPROVED BY', $box2X + 10, $this->currentY - 14, 'F2', 7.5, [0.4, 0.4, 0.4]);
        $reviewerName = $report->reviewer ? $report->reviewer->name : 'Unassigned';
        $this->drawText($reviewerName, $box2X + 10, $this->currentY - 38, 'F2', 9, [0.1, 0.1, 0.1]);
        $revDate = $report->reviewed_at ? Carbon::parse($report->reviewed_at)->locale('en')->translatedFormat('d F Y') : ($report->status === WorkReport::STATUS_APPROVED ? Carbon::now()->locale('en')->translatedFormat('d F Y') : '-');
        $this->drawText("Date: {$revDate}", $box2X + 10, $this->currentY - 52, 'F1', 7.5, [0.5, 0.5, 0.5]);
        $statusSign = $report->status === WorkReport::STATUS_APPROVED ? '[ Officially Approved ]' : '[ Verification In Progress ]';
        $this->drawText($statusSign, $box2X + 10, $this->currentY - 64, 'F3', 7, [0.6, 0.6, 0.6]);

        $this->currentY -= ($boxHeight + 15);
    }

    protected function renderSectionHeading(string $title): void
    {
        $this->checkPageBreak(30);
        $this->drawText($title, $this->marginLeft, $this->currentY, 'F2', 10, [0.15, 0.15, 0.15]);
        $this->drawLine($this->marginLeft, $this->currentY - 4, $this->marginLeft + $this->contentWidth, $this->currentY - 4, [0.85, 0.85, 0.85], 0.75);
        $this->currentY -= 18;
    }

    protected function appendRunningHeaderAndFooter(int $pageIndex, int $totalPages, WorkReport $report): void
    {
        $headerY = $this->pageHeight - 35;
        $footerY = 32;

        $stream = "q\n";

        // Top running header
        $context = $report->project ? "[PROJECT: " . $report->project->title . "]" : "[WORKSPACE]";
        $headerLeft = "TUNTAS  |  OFFICIAL WORK REPORT {$context}";
        $stream .= $this->createPdfText($headerLeft, $this->marginLeft, $headerY, 'F2', 7.5, [0.4, 0.4, 0.4]);
        $dateStr = Carbon::now()->locale('en')->translatedFormat('d M Y');
        $stream .= $this->createPdfText($dateStr, $this->pageWidth - $this->marginRight - 55, $headerY, 'F1', 7.5, [0.5, 0.5, 0.5]);
        // Top divider line
        $stream .= $this->createPdfLine($this->marginLeft, $headerY - 8, $this->pageWidth - $this->marginRight, $headerY - 8, [0.88, 0.88, 0.88], 0.5);

        // Bottom running footer
        // Bottom divider line
        $stream .= $this->createPdfLine($this->marginLeft, $footerY + 14, $this->pageWidth - $this->marginRight, $footerY + 14, [0.88, 0.88, 0.88], 0.5);
        $footerLeft = "Generated via Tuntas System  •  Officially Verified Document";
        $stream .= $this->createPdfText($footerLeft, $this->marginLeft, $footerY, 'F1', 7.5, [0.5, 0.5, 0.5]);
        $pageStr = "Page " . ($pageIndex + 1) . " of {$totalPages}";
        $pageStrW = $this->getStringWidth($pageStr, 7.5, false);
        $stream .= $this->createPdfText($pageStr, $this->pageWidth - $this->marginRight - $pageStrW, $footerY, 'F2', 7.5, [0.35, 0.35, 0.35]);

        $stream .= "Q\n";

        // Prepend header/footer commands to the page stream
        $this->pages[$pageIndex] = $stream . $this->pages[$pageIndex];
    }

    protected function getStatusBadgeInfo(string $status): array
    {
        return match ($status) {
            WorkReport::STATUS_APPROVED => [
                'bg' => [0.90, 0.97, 0.92],
                'border' => [0.65, 0.88, 0.72],
                'text' => [0.10, 0.48, 0.22],
            ],
            WorkReport::STATUS_SUBMITTED => [
                'bg' => [0.15, 0.15, 0.15],
                'border' => [0.1, 0.1, 0.1],
                'text' => [1, 1, 1],
            ],
            WorkReport::STATUS_IN_REVIEW => [
                'bg' => [0.92, 0.92, 0.92],
                'border' => [0.78, 0.78, 0.78],
                'text' => [0.25, 0.25, 0.25],
            ],
            WorkReport::STATUS_REVISION_REQUESTED => [
                'bg' => [0.99, 0.95, 0.88],
                'border' => [0.95, 0.82, 0.55],
                'text' => [0.65, 0.38, 0.05],
            ],
            WorkReport::STATUS_REJECTED => [
                'bg' => [0.99, 0.92, 0.93],
                'border' => [0.95, 0.70, 0.72],
                'text' => [0.72, 0.15, 0.20],
            ],
            default => [
                'bg' => [0.95, 0.95, 0.95],
                'border' => [0.85, 0.85, 0.85],
                'text' => [0.4, 0.4, 0.4],
            ],
        };
    }

    protected function parseContentToBlocks(string $content): array
    {
        $blocks = [];

        // Check if content has HTML elements
        if (preg_match('/<[a-z][\s\S]*>/i', $content)) {
            // Match paragraphs, headings, list items, and blockquotes
            preg_match_all('/<(h[1-6]|p|li|blockquote|pre)[^>]*>(.*?)<\/\1>/is', $content, $matches, PREG_SET_ORDER);

            if (!empty($matches)) {
                foreach ($matches as $match) {
                    $tag = strtolower($match[1]);
                    $inner = trim(strip_tags($match[2]));
                    if (empty($inner)) continue;

                    if (str_starts_with($tag, 'h')) {
                        $blocks[] = ['type' => 'heading', 'text' => $inner];
                    } elseif ($tag === 'li') {
                        $blocks[] = ['type' => 'bullet', 'text' => $inner];
                    } elseif ($tag === 'pre') {
                        $blocks[] = ['type' => 'code', 'text' => $inner];
                    } else {
                        $blocks[] = ['type' => 'paragraph', 'text' => $inner];
                    }
                }
            } else {
                $clean = strip_tags(str_replace(['<br>', '<br/>', '<br />'], "\n", $content));
                foreach (explode("\n\n", $clean) as $para) {
                    $para = trim($para);
                    if ($para) $blocks[] = ['type' => 'paragraph', 'text' => $para];
                }
            }
        } else {
            // Plain text or markdown
            $paragraphs = explode("\n\n", $content);
            foreach ($paragraphs as $para) {
                $para = trim($para);
                if (empty($para)) continue;

                if (str_starts_with($para, '#')) {
                    $headingText = ltrim($para, '# ');
                    $blocks[] = ['type' => 'heading', 'text' => $headingText];
                } elseif (str_starts_with($para, '- ') || str_starts_with($para, '* ') || str_starts_with($para, '• ')) {
                    $lines = explode("\n", $para);
                    foreach ($lines as $line) {
                        $cleanLine = preg_replace('/^[-*•]\s+/', '', trim($line));
                        if ($cleanLine) $blocks[] = ['type' => 'bullet', 'text' => $cleanLine];
                    }
                } else {
                    $blocks[] = ['type' => 'paragraph', 'text' => $para];
                }
            }
        }

        return $blocks;
    }

    /**
     * Wrap text into lines fitting maxWidth.
     */
    protected function wrapText(string $text, float $maxWidth, float $fontSize, bool $bold = false): array
    {
        $text = str_replace(["\r\n", "\r"], "\n", $text);
        $paragraphs = explode("\n", $text);
        $allLines = [];

        foreach ($paragraphs as $para) {
            $words = preg_split('/\s+/', $para, -1, PREG_SPLIT_NO_EMPTY);
            if (empty($words)) {
                continue;
            }

            $currentLine = '';
            foreach ($words as $word) {
                $testLine = ($currentLine === '') ? $word : "{$currentLine} {$word}";
                $width = $this->getStringWidth($testLine, $fontSize, $bold);

                if ($width <= $maxWidth) {
                    $currentLine = $testLine;
                } else {
                    if ($currentLine !== '') {
                        $allLines[] = $currentLine;
                        $currentLine = $word;
                    } else {
                        // Single word is wider than maxWidth, force split
                        $allLines[] = $word;
                        $currentLine = '';
                    }
                }
            }

            if ($currentLine !== '') {
                $allLines[] = $currentLine;
            }
        }

        return $allLines;
    }

    protected function getStringWidth(string $text, float $fontSize, bool $bold = false): float
    {
        // Proportional Helvetica approximation: average char factor ~0.53 (bold ~0.58)
        $factor = $bold ? 0.58 : 0.52;
        return strlen($text) * $fontSize * $factor;
    }

    protected function truncateString(string $text, float $maxWidth, float $fontSize): string
    {
        if ($this->getStringWidth($text, $fontSize) <= $maxWidth) {
            return $text;
        }

        while (strlen($text) > 3 && $this->getStringWidth($text . '...', $fontSize) > $maxWidth) {
            $text = substr($text, 0, -1);
        }

        return $text . '...';
    }

    // PDF Graphic Primitives
    protected function drawText(string $text, float $x, float $y, string $font = 'F1', float $size = 10, array $rgb = [0, 0, 0]): void
    {
        $this->pages[$this->currentPageIndex] .= $this->createPdfText($text, $x, $y, $font, $size, $rgb);
    }

    protected function createPdfText(string $text, float $x, float $y, string $font, float $size, array $rgb): string
    {
        $escaped = $this->escapePdfString($text);
        $r = sprintf("%.2f", $rgb[0]);
        $g = sprintf("%.2f", $rgb[1]);
        $b = sprintf("%.2f", $rgb[2]);
        $xStr = sprintf("%.2f", $x);
        $yStr = sprintf("%.2f", $y);
        $sizeStr = sprintf("%.2f", $size);

        return "BT /{$font} {$sizeStr} Tf {$r} {$g} {$b} rg 1 0 0 1 {$xStr} {$yStr} Tm ({$escaped}) Tj ET\n";
    }

    protected function drawRect(float $x, float $y, float $w, float $h, ?array $fillRgb = null, ?array $strokeRgb = null, float $lineWidth = 1.0): void
    {
        $xS = sprintf("%.2f", $x);
        $yS = sprintf("%.2f", $y);
        $wS = sprintf("%.2f", $w);
        $hS = sprintf("%.2f", $h);
        $lwS = sprintf("%.2f", $lineWidth);

        $stream = "q {$lwS} w ";

        if ($fillRgb !== null && $strokeRgb !== null) {
            $stream .= sprintf("%.2f %.2f %.2f rg %.2f %.2f %.2f RG {$xS} {$yS} {$wS} {$hS} re B ", $fillRgb[0], $fillRgb[1], $fillRgb[2], $strokeRgb[0], $strokeRgb[1], $strokeRgb[2]);
        } elseif ($fillRgb !== null) {
            $stream .= sprintf("%.2f %.2f %.2f rg {$xS} {$yS} {$wS} {$hS} re f ", $fillRgb[0], $fillRgb[1], $fillRgb[2]);
        } elseif ($strokeRgb !== null) {
            $stream .= sprintf("%.2f %.2f %.2f RG {$xS} {$yS} {$wS} {$hS} re s ", $strokeRgb[0], $strokeRgb[1], $strokeRgb[2]);
        }

        $stream .= "Q\n";
        $this->pages[$this->currentPageIndex] .= $stream;
    }

    protected function drawLine(float $x1, float $y1, float $x2, float $y2, array $rgb = [0.8, 0.8, 0.8], float $lineWidth = 0.5): void
    {
        $this->pages[$this->currentPageIndex] .= $this->createPdfLine($x1, $y1, $x2, $y2, $rgb, $lineWidth);
    }

    protected function createPdfLine(float $x1, float $y1, float $x2, float $y2, array $rgb, float $lineWidth): string
    {
        $x1S = sprintf("%.2f", $x1);
        $y1S = sprintf("%.2f", $y1);
        $x2S = sprintf("%.2f", $x2);
        $y2S = sprintf("%.2f", $y2);
        $lwS = sprintf("%.2f", $lineWidth);
        $r = sprintf("%.2f", $rgb[0]);
        $g = sprintf("%.2f", $rgb[1]);
        $b = sprintf("%.2f", $rgb[2]);

        return "q {$lwS} w {$r} {$g} {$b} RG {$x1S} {$y1S} m {$x2S} {$y2S} l S Q\n";
    }

    protected function escapePdfString(string $text): string
    {
        // Transliterate UTF-8 characters to WinAnsi compatible characters
        $winAnsi = @iconv('UTF-8', 'Windows-1252//TRANSLIT', $text);
        if ($winAnsi === false) {
            $winAnsi = mb_convert_encoding($text, 'ISO-8859-1', 'UTF-8');
        }

        // Escape backslashes and parentheses
        $escaped = str_replace('\\', '\\\\', $winAnsi);
        $escaped = str_replace('(', '\\(', $escaped);
        $escaped = str_replace(')', '\\)', $escaped);

        return $escaped;
    }

    /**
     * Assemble all generated pages and fonts into a valid PDF-1.4 file.
     */
    protected function buildPdfBinary(): string
    {
        $objects = [];
        $objIndex = 1;

        // 1. Catalog
        $catalogObjNum = $objIndex++;
        // 2. Pages Tree
        $pagesObjNum = $objIndex++;

        // Fonts
        $f1ObjNum = $objIndex++; // Helvetica
        $f2ObjNum = $objIndex++; // Helvetica-Bold
        $f3ObjNum = $objIndex++; // Helvetica-Oblique
        $f4ObjNum = $objIndex++; // Courier

        $objects[$f1ObjNum] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
        $objects[$f2ObjNum] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
        $objects[$f3ObjNum] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique /Encoding /WinAnsiEncoding >>";
        $objects[$f4ObjNum] = "<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>";

        $pageObjNums = [];
        foreach ($this->pages as $pageContent) {
            $contentObjNum = $objIndex++;
            $pageObjNum = $objIndex++;
            $pageObjNums[] = $pageObjNum;

            $contentLen = strlen($pageContent);
            $objects[$contentObjNum] = "<< /Length {$contentLen} >>\nstream\n{$pageContent}\nendstream";

            $objects[$pageObjNum] = "<< /Type /Page /Parent {$pagesObjNum} 0 R /MediaBox [0 0 {$this->pageWidth} {$this->pageHeight}] " .
                "/Contents {$contentObjNum} 0 R /Resources << /Font << " .
                "/F1 {$f1ObjNum} 0 R /F2 {$f2ObjNum} 0 R /F3 {$f3ObjNum} 0 R /F4 {$f4ObjNum} 0 R >> >> >>";
        }

        $kids = implode(' ', array_map(fn($num) => "{$num} 0 R", $pageObjNums));
        $pageCount = count($pageObjNums);

        $objects[$catalogObjNum] = "<< /Type /Catalog /Pages {$pagesObjNum} 0 R >>";
        $objects[$pagesObjNum] = "<< /Type /Pages /Kids [{$kids}] /Count {$pageCount} >>";

        // Build PDF document bytes with correct xref table
        $pdf = "%PDF-1.4\n";
        $offsets = [];

        ksort($objects);
        foreach ($objects as $num => $objBody) {
            $offsets[$num] = strlen($pdf);
            $pdf .= "{$num} 0 obj\n{$objBody}\nendobj\n";
        }

        $startXref = strlen($pdf);
        $totalObjects = count($objects);
        $pdf .= "xref\n0 " . ($totalObjects + 1) . "\n";
        $pdf .= "0000000000 65535 f \n";
        for ($i = 1; $i <= $totalObjects; $i++) {
            $pdf .= sprintf("%010d 00000 n \n", $offsets[$i]);
        }

        $pdf .= "trailer\n<< /Size " . ($totalObjects + 1) . " /Root {$catalogObjNum} 0 R >>\n";
        $pdf .= "startxref\n{$startXref}\n%%EOF\n";

        return $pdf;
    }
}
