/** GeoJSON point: longitude first. An invalid one is refused by the geospatial index. */
export const coordSchema = {
  type: "object",
  required: ["type", "coordinates"],
  properties: {
    type: { type: "string", enum: ["Point"] },
    coordinates: {
      type: "array",
      minItems: 2,
      additionalItems: false,
      items: [
        { type: "number", minimum: -180, maximum: 180 },
        { type: "number", minimum: -90, maximum: 90 },
      ],
    },
  },
};
