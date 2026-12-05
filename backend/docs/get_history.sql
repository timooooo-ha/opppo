SELECT 
	ticket."Number",
	hist."Field",
	hist."OldValue",
	hist."NewValue"
FROM public.history_entries hist
JOIN public.tickets AS ticket
	ON hist."TicketId" = ticket."Id"
ORDER BY "ChangedAt" ASC 