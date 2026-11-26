import ServiceCard from "@/components/cards/ServicesCard";
import { Service } from "@/types/services";

export default function ProductGrid({ services }: { services: Service[] }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
      {services.map((service) => (
        <ServiceCard
          key={service.id || service.slug}
          service={service}
        />
      ))}
    </div>
  );
}