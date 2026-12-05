import { Injectable, NotFoundException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { ContactosPasajeroEntity } from './contactos-pasajero.entity';
import { PasajerosEntity } from '../pasajeros/pasajeros.entity';
import { CreateContactoPasajeroDto } from './dto/create-contacto-pasajero.dto';
import { UpdateContactoPasajeroDto } from './dto/update-contacto-pasajero.dto';

@Injectable()
export class ContactosPasajeroService {
  constructor(
    @InjectRepository(ContactosPasajeroEntity)
    private readonly contactosRepository: Repository<ContactosPasajeroEntity>,
    @InjectRepository(PasajerosEntity)
    private readonly pasajerosRepository: Repository<PasajerosEntity>,
  ) {}

  // Sin paginar: un pasajero tiene pocos contactos
  async getByPasajero(idPasajero: number, incluirBajas = false) {
    await this.validarPasajero(idPasajero);

    return this.contactosRepository.find({
      where: { idPasajero, ...(incluirBajas ? {} : { estado: 'A' }) },
      order: { idContacto: 'ASC' },
    });
  }

  async create(idPasajero: number, dto: CreateContactoPasajeroDto) {
    await this.validarPasajero(idPasajero);

    const contacto = this.contactosRepository.create({
      ...dto,
      idPasajero,
      estado: 'A',
    });
    return this.contactosRepository.save(contacto);
  }

  // Se busca por pasajero y contacto: no se puede editar el contacto de otro pasajero
  async update(
    idPasajero: number,
    idContacto: number,
    dto: UpdateContactoPasajeroDto,
  ) {
    const item = await this.contactosRepository.findOneBy({
      idContacto,
      idPasajero,
    });
    if (!item) {
      throw new NotFoundException(
        `Contacto con id ${idContacto} no encontrado para el pasajero ${idPasajero}`,
      );
    }

    return this.contactosRepository.save(
      this.contactosRepository.merge(item, dto),
    );
  }

  private async validarPasajero(idPasajero: number) {
    const existe = await this.pasajerosRepository.existsBy({ idPasajero });
    if (!existe) {
      throw new NotFoundException(
        `Pasajero con id ${idPasajero} no encontrado`,
      );
    }
  }
}
