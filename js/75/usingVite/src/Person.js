import dayjs from 'dayjs'

export default class Person {
  constructor(name, birthDate) {
    this.name = name
    this.birthDate = dayjs(birthDate)
  }

  getAge() {
    return dayjs().diff(this.birthDate, 'year')
  }
}