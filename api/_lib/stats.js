/**
 * Computes attendance headcount, travel, and concern summary metrics for the admin dashboard.
 */
function computeDashboardStats(rsvps = [], concerns = []) {
  const stats = {
    totalParties: rsvps.length,
    attendingParties: 0,
    decliningParties: 0,
    totalGuestsResponded: 0,
    attendingGuests: 0,
    ceremonyGuests: 0,
    receptionGuests: 0,
    declinedGuests: 0,
    overseasParties: 0,
    overseasGuests: 0,
    localParties: 0,
    localGuests: 0,
    openConcerns: 0,
    totalConcerns: concerns.length
  };

  for (const rsvp of rsvps) {
    const count = Number(rsvp.guest_count) || (Array.isArray(rsvp.guest_names) ? rsvp.guest_names.length : 1);
    stats.totalGuestsResponded += count;

    if (rsvp.attendance === 'Regretfully Declines') {
      stats.decliningParties += 1;
      stats.declinedGuests += count;
    } else {
      stats.attendingParties += 1;
      stats.attendingGuests += count;
      if (rsvp.attendance === 'Joyfully Accepts' || rsvp.attendance === 'Ceremony Only') {
        stats.ceremonyGuests += count;
      }
      if (rsvp.attendance === 'Joyfully Accepts' || rsvp.attendance === 'Reception Only') {
        stats.receptionGuests += count;
      }
    }

    if (rsvp.origin === 'Outside Singapore') {
      stats.overseasParties += 1;
      stats.overseasGuests += count;
    } else {
      stats.localParties += 1;
      stats.localGuests += count;
    }
  }

  for (const concern of concerns) {
    if (concern.status === 'open') {
      stats.openConcerns += 1;
    }
  }

  return stats;
}

module.exports = { computeDashboardStats };
