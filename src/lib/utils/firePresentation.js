const escapeHtml = (value) =>
    String(value).replace(
        /[&<>"']/g,
        (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]),
    );

export function fireMarkerLabel(location) {
    if (location.hotspot)
        return `Satellite hotspot: ${location.district}, ${location.observation_date} at ${location.time} IST. Open details.`;
    return `Fire observation: ${location.district ?? 'unassigned district'}, ${
        location.observation_date ?? 'date unavailable'
    }. Open details.`;
}

export function firePopupHtml(location) {
    if (location.hotspot)
        return `NASA FIRMS · NOAA-20 VIIRS<br>${escapeHtml(location.district)}<br>${escapeHtml(
            location.observation_date,
        )} · ${escapeHtml(location.time)} IST<br>Confidence: ${escapeHtml(
            location.confidence,
        )}<br>Cause unknown`;
    // IARI preserves the publisher's clock value. Its timezone is not confirmed,
    // so keep it separate from the observation date and never label it UTC/IST.
    const time =
        location.district_assignment === 'publisher' &&
        typeof location.acqtime === 'string' &&
        /^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(location.acqtime)
            ? location.acqtime
            : null;
    return `District: ${escapeHtml(location.district ?? 'Unassigned (source state retained)')}${
        location.observation_date ? `<br>Date: ${escapeHtml(location.observation_date)} (IST)` : ''
    }<br>Time: ${
        time ? `${escapeHtml(time)} (publisher time; timezone unspecified)` : 'unavailable'
    }${location.sat ? `<br>Satellite: ${escapeHtml(location.sat)}` : ''}${
        location.shared_observation_states?.length > 1
            ? '<br>Also counted in the other state by IARI.'
            : ''
    }`;
}
