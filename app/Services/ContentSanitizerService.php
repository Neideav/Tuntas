<?php

namespace App\Services;

class ContentSanitizerService
{
    /**
     * Sanitize HTML/Markdown content to prevent Stored XSS attacks
     * while preserving rich text formatting, headings, code blocks, lists, and links.
     */
    public function sanitize(?string $content): string
    {
        if (empty($content)) {
            return '';
        }

        // 1. Strip dangerous tags completely
        $dangerousTags = [
            '/<script\b[^>]*>(.*?)<\/script>/is',
            '/<iframe\b[^>]*>(.*?)<\/iframe>/is',
            '/<object\b[^>]*>(.*?)<\/object>/is',
            '/<embed\b[^>]*>(.*?)<\/embed>/is',
            '/<applet\b[^>]*>(.*?)<\/applet>/is',
            '/<meta\b[^>]*>/is',
            '/<link\b[^>]*>/is',
            '/<style\b[^>]*>(.*?)<\/style>/is',
            '/<form\b[^>]*>(.*?)<\/form>/is',
            '/<base\b[^>]*>/is',
            '/<svg\b[^>]*>(.*?)<\/svg>/is',
            '/<math\b[^>]*>(.*?)<\/math>/is',
            '/<marquee\b[^>]*>(.*?)<\/marquee>/is',
        ];
        $sanitized = preg_replace($dangerousTags, '', $content);

        // 2. Strip inline event handlers like onerror, onclick, onload, onmouseover, etc.
        $sanitized = preg_replace('/\s*on[a-zA-Z0-9_\-]+\s*=\s*(["\']).*?\1/is', '', $sanitized);
        $sanitized = preg_replace('/\s*on[a-zA-Z0-9_\-]+\s*=\s*[^>\s]+/is', '', $sanitized);

        // 3. Strip dangerous URL protocols (javascript:, data:text/html, vbscript:)
        $sanitized = preg_replace('/href\s*=\s*(["\'])\s*(javascript|vbscript|data:\s*text\/html):.*?\1/is', 'href="#"', $sanitized);
        $sanitized = preg_replace('/src\s*=\s*(["\'])\s*(javascript|vbscript):.*?\1/is', 'src=""', $sanitized);

        return trim($sanitized);
    }
}
