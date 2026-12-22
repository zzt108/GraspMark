---
title: Garden sensor guide
status: draft
---

# Garden sensor guide

This guide describes an invented garden sensor. It measures soil moisture and sends
the values to a small server in the house. Read the
[safety notes](docs/safety.md) before you start.

## Parts

| Part    | Count | Note                  |
| ------- | ----: | --------------------- |
| Sensor  |     3 | one for each bed      |
| Battery |     6 | type AA               |
| Server  |     1 | any small computer    |

## Setup

1. Put the batteries into the sensor.
2. Push the sensor into the soil:
   - at least 5 cm deep
   - not next to a stone
3. Start the server with `garden-server --port 8080`.

```bash
garden-server --port 8080
curl http://localhost:8080/status
```

> [!WARNING]
> Do not open the sensor while it is wet.

## Settings

The server reads the file `garden.json`:

```json
{
  "interval_minutes": 15,
  "beds": ["herbs", "tomatoes", "roses"]
}
```

| Setting            | Meaning                                  |
| ------------------ | ---------------------------------------- |
| `interval_minutes` | time between two values                  |
| `beds`             | names of the beds<br>in the order wanted |

### How a value travels

```mermaid
sequenceDiagram
  Sensor->>Server: moisture
  Server-->>Page: chart
```

![The page with the chart](images/chart.png)

## Open points

- [x] Choose the batteries
- [ ] Measure the range in the *rear* garden
- [ ] Decide what happens when the server is __off__

<!-- Reviewer: is the range enough? -->

The value 0 means "dry" and 100 means "wet".[^1] Values below 20 need water\*.

---

Questions go to the _garden team_.

[^1]: The scale is invented.
