import { useEffect } from 'react';
import { CircleMarker, MapContainer, TileLayer, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

function MapCenter({ position }) {
  const map = useMap();

  useEffect(() => {
    map.setView(position, map.getZoom());
  }, [map, position.lat, position.lng]);

  return null;
}

export default function RideMap({ position }) {
  return (
    <MapContainer className="ride-map" center={position} zoom={15} scrollWheelZoom={false}>
      <MapCenter position={position} />
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <CircleMarker
        center={position}
        radius={10}
        pathOptions={{ color: '#7d5516', fillColor: '#b8812a', fillOpacity: 0.9 }}
      />
    </MapContainer>
  );
}
