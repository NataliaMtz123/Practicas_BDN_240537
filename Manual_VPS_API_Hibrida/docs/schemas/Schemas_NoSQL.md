# Validadores y vistas MongoDB 7

Catálogo de `db_test_u3` obtenido tras la migración. `additionalProperties: false` restringe los campos al contrato compilado.

## col_logs

Nivel `strict`. Acción `error`.

```json
{
  "$jsonSchema": {
    "bsonType": "object",
    "required": [
      "_id",
      "timestamp",
      "source",
      "operation",
      "authenticated_user",
      "role",
      "collection",
      "description",
      "operation_status"
    ],
    "additionalProperties": false,
    "properties": {
      "_id": {
        "bsonType": "string",
        "minLength": 1
      },
      "timestamp": {
        "bsonType": "date"
      },
      "source": {
        "enum": [
          "etl",
          "api",
          "graphql",
          "simulation",
          "isolated_test"
        ]
      },
      "operation": {
        "enum": [
          "Create",
          "Read",
          "Update",
          "Delete"
        ]
      },
      "authenticated_user": {
        "bsonType": "string",
        "minLength": 1
      },
      "role": {
        "bsonType": "string",
        "minLength": 1
      },
      "source_ip": {
        "bsonType": [
          "string",
          "null"
        ]
      },
      "collection": {
        "bsonType": "string",
        "minLength": 1
      },
      "document_id": {
        "bsonType": [
          "string",
          "null"
        ]
      },
      "description": {
        "bsonType": "string",
        "minLength": 1
      },
      "operation_status": {
        "enum": [
          "pending",
          "success",
          "denied",
          "error"
        ]
      },
      "previous_data": {
        "bsonType": [
          "object",
          "null"
        ]
      },
      "new_data": {
        "bsonType": [
          "object",
          "null"
        ]
      },
      "request_id": {
        "bsonType": [
          "string",
          "null"
        ]
      },
      "job_id": {
        "bsonType": [
          "string",
          "null"
        ]
      },
      "actor_id": {
        "bsonType": [
          "int",
          "null"
        ]
      },
      "actor_role": {
        "bsonType": [
          "string",
          "null"
        ]
      },
      "engine": {
        "bsonType": [
          "string",
          "null"
        ]
      },
      "resource": {
        "bsonType": [
          "string",
          "null"
        ]
      },
      "record_id": {
        "bsonType": [
          "string",
          "null"
        ]
      },
      "method": {
        "bsonType": [
          "string",
          "null"
        ]
      },
      "endpoint": {
        "bsonType": [
          "string",
          "null"
        ]
      },
      "outcome": {
        "bsonType": [
          "string",
          "null"
        ]
      },
      "http_status": {
        "bsonType": [
          "int",
          "null"
        ]
      },
      "duration_ms": {
        "bsonType": [
          "int",
          "long",
          "double",
          "null"
        ]
      }
    }
  }
}
```

## col_products_reviews

Nivel `strict`. Acción `error`.

```json
{
  "$jsonSchema": {
    "bsonType": "object",
    "required": [
      "_id",
      "demo",
      "creation_date",
      "last_update",
      "review_id",
      "user_id",
      "product_id",
      "product_sku",
      "rating",
      "comment",
      "verified_purchase",
      "status"
    ],
    "additionalProperties": false,
    "properties": {
      "_id": {
        "bsonType": "string",
        "minLength": 1
      },
      "demo": {
        "bsonType": "bool"
      },
      "creation_date": {
        "bsonType": "date"
      },
      "last_update": {
        "bsonType": "date"
      },
      "etl_hash": {
        "bsonType": "string",
        "pattern": "^[a-f0-9]{64}$"
      },
      "source": {
        "enum": [
          "etl",
          "api",
          "graphql",
          "simulation",
          "isolated_test"
        ]
      },
      "review_id": {
        "bsonType": "string",
        "minLength": 1
      },
      "user_id": {
        "bsonType": "int",
        "minimum": 1
      },
      "product_id": {
        "bsonType": "int",
        "minimum": 1
      },
      "product_sku": {
        "bsonType": "string",
        "minLength": 1
      },
      "seller_user_id": {
        "bsonType": [
          "int",
          "null"
        ]
      },
      "rating": {
        "bsonType": "int",
        "minimum": 1,
        "maximum": 5
      },
      "comment": {
        "bsonType": "string",
        "maxLength": 1000
      },
      "verified_purchase": {
        "bsonType": "bool"
      },
      "revision": {
        "bsonType": "int",
        "minimum": 1
      },
      "status": {
        "bsonType": "bool"
      }
    }
  }
}
```

## col_shipment_tracking

Nivel `strict`. Acción `error`.

```json
{
  "$jsonSchema": {
    "bsonType": "object",
    "required": [
      "_id",
      "demo",
      "creation_date",
      "last_update",
      "shipment_id",
      "seller_user_id",
      "tracking_number",
      "carrier",
      "order_status",
      "status",
      "events"
    ],
    "additionalProperties": false,
    "properties": {
      "_id": {
        "bsonType": "string",
        "minLength": 1
      },
      "demo": {
        "bsonType": "bool"
      },
      "creation_date": {
        "bsonType": "date"
      },
      "last_update": {
        "bsonType": "date"
      },
      "etl_hash": {
        "bsonType": "string",
        "pattern": "^[a-f0-9]{64}$"
      },
      "source": {
        "enum": [
          "etl",
          "api",
          "graphql",
          "simulation",
          "isolated_test"
        ]
      },
      "shipment_id": {
        "bsonType": "string",
        "minLength": 1
      },
      "order_id": {
        "bsonType": "int",
        "minimum": 1
      },
      "seller_order_id": {
        "bsonType": "int",
        "minimum": 1
      },
      "seller_user_id": {
        "bsonType": [
          "int",
          "null"
        ]
      },
      "tracking_number": {
        "bsonType": "string",
        "minLength": 1
      },
      "carrier": {
        "bsonType": "string",
        "minLength": 1
      },
      "package_no": {
        "bsonType": "int",
        "minimum": 1
      },
      "simulation_only": {
        "bsonType": "bool"
      },
      "order_status": {
        "enum": [
          "Pending",
          "Accepted",
          "Preparing",
          "Sent",
          "Delivered",
          "Canceled",
          "Returned"
        ]
      },
      "status": {
        "enum": [
          "pending",
          "preparing",
          "in_transit",
          "delivered",
          "canceled",
          "returned"
        ]
      },
      "estimated_delivery": {
        "bsonType": [
          "date",
          "null"
        ]
      },
      "events": {
        "bsonType": "array",
        "items": {
          "bsonType": "object",
          "required": [
            "sequence_no",
            "occurred_at",
            "status"
          ],
          "additionalProperties": false,
          "properties": {
            "sequence_no": {
              "bsonType": "int",
              "minimum": 1
            },
            "occurred_at": {
              "bsonType": "date"
            },
            "status": {
              "enum": [
                "pending",
                "preparing",
                "in_transit",
                "delivered",
                "canceled",
                "returned"
              ]
            },
            "description": {
              "bsonType": "string",
              "maxLength": 300
            }
          }
        }
      }
    },
    "anyOf": [
      {
        "required": [
          "order_id",
          "source"
        ],
        "properties": {
          "source": {
            "enum": [
              "api",
              "graphql",
              "simulation",
              "isolated_test"
            ]
          }
        }
      },
      {
        "required": [
          "seller_order_id"
        ],
        "properties": {
          "source": {
            "enum": [
              "etl"
            ]
          }
        }
      }
    ]
  }
}
```

## col_users_adress

Nivel `strict`. Acción `error`.

```json
{
  "$jsonSchema": {
    "bsonType": "object",
    "required": [
      "_id",
      "demo",
      "creation_date",
      "last_update",
      "user_id",
      "address_id",
      "street",
      "exterior_number",
      "neighborhood",
      "city",
      "state",
      "postal_code",
      "country",
      "status"
    ],
    "additionalProperties": false,
    "properties": {
      "_id": {
        "bsonType": "string",
        "minLength": 1
      },
      "demo": {
        "bsonType": "bool"
      },
      "creation_date": {
        "bsonType": "date"
      },
      "last_update": {
        "bsonType": "date"
      },
      "etl_hash": {
        "bsonType": "string",
        "pattern": "^[a-f0-9]{64}$"
      },
      "source": {
        "enum": [
          "etl",
          "api",
          "graphql",
          "simulation",
          "isolated_test"
        ]
      },
      "user_id": {
        "bsonType": "int",
        "minimum": 1
      },
      "address_id": {
        "bsonType": "string",
        "minLength": 1
      },
      "street": {
        "bsonType": "string",
        "minLength": 1
      },
      "exterior_number": {
        "bsonType": "string",
        "minLength": 1
      },
      "interior_number": {
        "bsonType": [
          "string",
          "null"
        ]
      },
      "neighborhood": {
        "bsonType": "string",
        "minLength": 1
      },
      "city": {
        "bsonType": "string",
        "minLength": 1
      },
      "state": {
        "bsonType": "string",
        "minLength": 1
      },
      "postal_code": {
        "bsonType": "string",
        "pattern": "^[0-9]{5}$"
      },
      "country": {
        "enum": [
          "MX"
        ]
      },
      "status": {
        "bsonType": "bool"
      }
    }
  }
}
```

## Vistas instaladas

### vw_shipments_in_transit

Colección de origen `col_shipment_tracking`.

```json
[
  {
    "$match": {
      "status": "in_transit"
    }
  },
  {
    "$project": {
      "shipment_id": 1,
      "status": 1,
      "carrier": 1,
      "estimated_delivery": 1
    }
  }
]
```

### vw_logs_denied

Colección de origen `col_logs`.

```json
[
  {
    "$match": {
      "operation_status": "denied"
    }
  },
  {
    "$project": {
      "timestamp": 1,
      "operation": 1,
      "source": 1,
      "role": 1,
      "collection": 1
    }
  }
]
```

### vw_public_reviews

Colección de origen `col_products_reviews`.

```json
[
  {
    "$match": {
      "status": true
    }
  },
  {
    "$project": {
      "product_id": 1,
      "rating": 1,
      "creation_date": 1
    }
  }
]
```

### vw_user_addresses

Colección de origen `col_users_adress`.

```json
[
  {
    "$match": {
      "status": true
    }
  },
  {
    "$project": {
      "_id": 0,
      "country": 1,
      "status": 1
    }
  }
]
```

### vw_seller_reviews

Colección de origen `col_products_reviews`.

```json
[
  {
    "$match": {
      "status": true,
      "seller_user_id": {
        "$type": "int"
      }
    }
  },
  {
    "$group": {
      "_id": {
        "seller_user_id": "$seller_user_id",
        "product_id": "$product_id"
      },
      "total_reviews": {
        "$sum": 1
      },
      "average_rating": {
        "$avg": "$rating"
      }
    }
  }
]
```
