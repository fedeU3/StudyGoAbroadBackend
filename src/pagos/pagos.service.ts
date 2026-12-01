import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { PagosEntity } from './pagos.entity';
import { PasajerosEntity } from '../pasajeros/pasajeros.entity';
import { ViajesPasajerosEntity } from '../viajes-pasajeros/viajes-pasajeros.entity';
import { CreatePagoDto } from './dto/create-pago.dto';
import { UpdatePagoDto } from './dto/update-pago.dto';

@Injectable()
export class PagosService {
  constructor(
    @InjectRepository(PagosEntity)
    private readonly pagosRepository: Repository<PagosEntity>,
    @InjectRepository(PasajerosEntity)
    private readonly pasajerosRepository: Repository<PasajerosEntity>,
    @InjectRepository(ViajesPasajerosEntity)
    private readonly viajesPasajerosRepository: Repository<ViajesPasajerosEntity>,
  ) { }

  // Historial del pasajero (de todos sus viajes) con el total abonado.
  // El estado de cada cuota está en /viajes/:id/pasajeros/:idPasajero/estado-cuenta.
  async getByPasajero(idPasajero: number) {
    await this.getPasajero(idPasajero);

    const items = await this.pagosRepository.find({
      where: { idPasajero },
      relations: { medioDePago: true },
      order: { fechaPago: 'ASC', idPago: 'ASC' },
    });

    // La suma la hace PostgreSQL sobre DECIMAL: el resultado es exacto
    const fila = await this.pagosRepository
      .createQueryBuilder('pago')
      .select('COALESCE(SUM(pago.montoAbonado), 0)::text', 'total')
      .where('pago.idPasajero = :idPasajero', { idPasajero })
      .getRawOne<{ total: string }>();

    return { items, totalAbonado: fila?.total ?? '0.00' };
  }

  async create(idPasajero: number, dto: CreatePagoDto) {
    await this.getPasajero(idPasajero);
    await this.validarInscripcion(idPasajero, dto.idViaje);
    this.validarFecha(dto.fechaPago);

    const pago = this.pagosRepository.create({
      ...dto,
      idPasajero,
      fechaPago: new Date(dto.fechaPago),
    });
    return this.pagosRepository.save(pago);
  }

  // También sirve para asignarle el viaje a un pago viejo que no lo tiene
  async update(id: number, dto: UpdatePagoDto) {
    const pago = await this.pagosRepository.findOneBy({ idPago: id });
    if (!pago) {
      throw new NotFoundException(`Pago con id ${id} no encontrado`);
    }

    if (dto.idViaje !== undefined) {
      await this.validarInscripcion(pago.idPasajero, dto.idViaje);
      pago.idViaje = dto.idViaje;
    }
    if (dto.fechaPago) {
      this.validarFecha(dto.fechaPago);
      pago.fechaPago = new Date(dto.fechaPago);
    }
    if (dto.idMedioDePago !== undefined) pago.idMedioDePago = dto.idMedioDePago;
    if (dto.montoAbonado) pago.montoAbonado = dto.montoAbonado;

    return this.pagosRepository.save(pago);
  }

  private async getPasajero(idPasajero: number) {
    const pasajero = await this.pasajerosRepository.findOneBy({ idPasajero });
    if (!pasajero) {
      throw new NotFoundException(`Pasajero con id ${idPasajero} no encontrado`);
    }

    return pasajero;
  }

  // El pago es de una inscripción: el pasajero tiene que estar en ese viaje
  private async validarInscripcion(idPasajero: number, idViaje: number) {
    const inscripto = await this.viajesPasajerosRepository.existsBy({ idPasajero, idViaje });
    if (!inscripto) {
      throw new BadRequestException(`El pasajero con id ${idPasajero} no está en el viaje ${idViaje}`);
    }
  }

  private validarFecha(fechaPago: string) {
    if (new Date(fechaPago) > new Date()) {
      throw new BadRequestException('fechaPago no puede ser futura');
    }
  }
}
