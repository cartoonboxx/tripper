self.addEventListener('push', (event) => {
  event.waitUntil(
    self.registration.showNotification('Tripper', {
      body: 'Завтра начинается поездка. Проверьте маршрут и чек-листы.',
      icon: '/pwa-192x192.png',
      tag: 'trip-reminder',
    }),
  )
})
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(self.clients.openWindow('/dashboard'))
})
