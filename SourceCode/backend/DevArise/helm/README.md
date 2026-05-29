# Devarise Helm Chart

Deploy Devarise Trading Platform to k3s/Kubernetes.

## Prerequisites

- Helm 3
- k3s or Kubernetes cluster
- Container registry (optional - for custom images)

## Build and Push Image

```bash
# From backend/Devarise directory
docker build -t your-registry/devarise-marketdataworker:latest .
docker push your-registry/devarise-marketdataworker:latest
```

For k3s local registry:
```bash
k3d registry create devarise-registry --port 5000
docker tag devarise-marketdataworker:latest k3d-devarise-registry.localhost:5000/devarise-marketdataworker:latest
docker push k3d-devarise-registry.localhost:5000/devarise-marketdataworker:latest
```

## Install

### With external Redis

```bash
helm install devarise ./helm/devarise \
  --set redis.external=true \
  --set redis.host=your-redis-host \
  --set zerodha.apiKey=YOUR_API_KEY \
  --set zerodha.accessToken=YOUR_ACCESS_TOKEN \
  --set marketDataWorker.image.repository=your-registry/devarise-marketdataworker \
  --set marketDataWorker.image.tag=latest
```

### With in-cluster Redis

```bash
helm install devarise ./helm/devarise \
  --set redis.external=false \
  --set redis.enabled=true \
  --set zerodha.apiKey=YOUR_API_KEY \
  --set zerodha.accessToken=YOUR_ACCESS_TOKEN
```

### Using values file (recommended for secrets)

Create `values-production.yaml` (do not commit):

```yaml
zerodha:
  apiKey: "xxx"
  accessToken: "xxx"

redis:
  external: true
  host: "redis.example.com"
  password: "optional-redis-password"

marketDataWorker:
  image:
    repository: your-registry/devarise-marketdataworker
    tag: "1.0.0"
```

```bash
helm install devarise ./helm/devarise -f values-production.yaml
```

## Upgrade

```bash
helm upgrade devarise ./helm/devarise -f values-production.yaml
```

## Uninstall

```bash
helm uninstall devarise
```
