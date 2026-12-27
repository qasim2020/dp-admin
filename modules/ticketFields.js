// The website saves a ticket's text as "comment" and the visitor's location as JSON in "meta",
// and does not save when it was sent. This gives the admin pages the fields they show.
const readLocation = (meta) => {
    try {
        let value = meta;
        // Some tickets have the JSON inside a JSON string
        for (let i = 0; i < 2 && typeof value === 'string'; i++) value = JSON.parse(value);
        return [value?.city, value?.country_name].filter(Boolean).join(', ');
    } catch (error) {
        return '';
    }
};

const toTicketView = (ticket) => ({
    ...ticket,
    message: ticket.message || ticket.comment || '',
    country: ticket.country || readLocation(ticket.meta),
    // The id holds the time the ticket was created
    createdAt: ticket.createdAt || ticket.created_at || ticket._id.getTimestamp(),
});

module.exports = { toTicketView };
