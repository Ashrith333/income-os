package com.incomeos.pilot;

import android.content.Intent;

/** Single-use, explicitly shared plain-text input. This class never stores,
 * logs or normalizes payloads; only the visible worker review may do so.
 * The caller clears the launch intent before any extra is read. */
final class SharedTextInput {
    static final int MAX_LENGTH = 2000;

    private SharedTextInput() {}

    static String consume(Intent incoming, Runnable clear) {
        if (incoming == null) return null;
        String action = incoming.getAction();
        if (!Intent.ACTION_SEND.equals(action) && !Intent.ACTION_SEND_MULTIPLE.equals(action)) return null;
        clear.run();
        if (!Intent.ACTION_SEND.equals(action) || !"text/plain".equals(incoming.getType())) return null;
        CharSequence payload = incoming.getCharSequenceExtra(Intent.EXTRA_TEXT);
        if (payload == null || payload.length() == 0 || payload.length() > MAX_LENGTH) return null;
        return payload.toString();
    }
}
