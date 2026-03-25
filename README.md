# Assignment A03 - API and Kubernetes Deployment

## Identitas

- Nama: `Zufar Romli Amri`
- NPM: `2306202694`
- Namespace Kubernetes: `suilens-2306202694`

## Ekspektasi hasil frontend setelah implementasi websocket

### Before POST

![Frontend Before POST](media/smoke-test-before-post.jpeg)

### After POST

![Frontend After POST](media/smoke-test-after-post.jpeg)

## OpenAPI Documentation

### Catalog Service

URL: `http://192.168.1.20:30001/docs`

![OpenAPI Catalog](media/docsopenapi-catalog.jpeg)

### Order Service

URL: `http://192.168.1.20:30002/docs`

![OpenAPI Order](media/docsopenapi-order.jpeg)

### Notification Service

URL: `http://192.168.1.20:30003/docs`

![OpenAPI Notification](media/docsopenapi-notification.jpeg)

## Output kubectl get pods -o wide

Perintah:

```bash
kubectl get pods -n suilens-2306202694 -o wide
```

Screenshot output:

![Kubectl Get Pods Wide](media/output-kubectl.jpeg)
