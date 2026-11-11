export type Vehicle = {
  id: string; title: string; year: number; price: number; mileage: string;
  status: 'Disponible' | 'En tránsito'; category: string; emoji: string;
  transmission: string; fuel: string; description: string;
};
export const vehicles: Vehicle[] = [
  {id:'v1',title:'Mazda CX-5 Touring',year:2019,price:98500,mileage:'68,000 km',status:'Disponible',category:'SUV',emoji:'🚙',transmission:'Automática',fuel:'Gasolina',description:'SUV familiar, cómoda y equipada. Datos de demostración.'},
  {id:'v2',title:'Toyota Hilux 4x4',year:2021,price:169900,mileage:'42,000 km',status:'Disponible',category:'Pickup',emoji:'🛻',transmission:'Automática',fuel:'Diésel',description:'Pickup para trabajo y aventura. Datos de demostración.'},
  {id:'v3',title:'Honda Civic Sport',year:2020,price:89500,mileage:'51,000 km',status:'Disponible',category:'Sedán',emoji:'🚗',transmission:'Automática',fuel:'Gasolina',description:'Sedán moderno y eficiente. Datos de demostración.'},
  {id:'v4',title:'Subaru Forester AWD',year:2022,price:124000,mileage:'Importación en curso',status:'En tránsito',category:'SUV',emoji:'🚙',transmission:'Automática',fuel:'Gasolina',description:'Unidad en proceso de importación. Datos de demostración.'}
];
export const money = (n:number) => 'Q ' + n.toLocaleString('es-GT', {maximumFractionDigits:0});
