// FORMULYAR_ONLY=1 болған сайтта (басқа мектептер) түбір беті бірден формулярға апарады
export async function onRequest({ request, env, next }) {
  if (env.FORMULYAR_ONLY === '1') {
    const u = new URL(request.url)
    if (!u.pathname.startsWith('/formulyar') && !u.pathname.startsWith('/api/')) {
      return Response.redirect(u.origin + '/formulyar/', 302)
    }
  }
  return next()
}
