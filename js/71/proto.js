const organism = {
 // does not have fur
    exists: true
};
const animal = Object.create(organism);
const mammal = Object.create(animal);
mammal.hasFur = true;
const dog = Object.create(mammal); // exsist through prototype chain
dog.speak = () => console.log('Woof!');
;

console.log(organism, dog.exists, dog.hasFur); // true, inherited from organism, true, inherited from mammal

const spot = Object.create(dog); // inherits from dog through prototype chain
spot.name = 'Spot';
spot.breed = 'Dalmatian';
spot.speak(); // should log 'Woof!' inherited from dog
console.log(spot.exists, spot.hasFur); // true, inherited from organism and mammal 

const fido = Object.create(spot); // instance of spot through prototype chain
fido.name = 'Fido';
fido.breed = 'Labrador'; 
fido.speak(); // I had a good ciggarette by the break, my mind is much clearer now. Hope my wife does not find out. Joking.

console.log(fido.exists, fido.hasFur); // true, inherited from organism and mammal 