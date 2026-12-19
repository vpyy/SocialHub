package com.socialhub.common.util;

import java.text.Normalizer;
import java.util.Locale;

/**
 * Utility for normalizing hashtags: strips leading '#', converts Vietnamese
 * characters (including đ/Đ) to unaccented ASCII, lowercases, and keeps [a-z0-9_].
 */
public final class HashtagUtils {

    private HashtagUtils() {
    }

    public static String normalize(String raw) {
        if (raw == null) {
            return "";
        }
        String stripped = raw.trim().replaceAll("^#+", "");
        if (stripped.isEmpty()) {
            return "";
        }
        String unaccented = Normalizer.normalize(stripped.replace('đ', 'd').replace('Đ', 'D'), Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "");
        return unaccented.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9_]", "");
    }
}
