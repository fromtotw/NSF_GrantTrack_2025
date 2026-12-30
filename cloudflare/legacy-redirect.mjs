const oldHost = "nsf-grant-tracker-2025.sequencingmaster.com";
const destination = "https://grant.sequencingmaster.com";

export default {
  fetch(request) {
    const url = new URL(request.url);
    if (url.hostname !== oldHost) return new Response(null, { status: 404 });
    // Never interpret the incoming path as a hostname, even if it starts with //.
    return Response.redirect(destination + url.pathname + url.search, 301);
  },
};
