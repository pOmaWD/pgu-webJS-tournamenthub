import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';

@Schema({ timestamps: true, versionKey: 'version' })
export class Player {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'Team', required: true })
  teamId: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'Tournament', required: true })
  tournamentId: Types.ObjectId;

  @Prop({ required: true, trim: true, minlength: 2, maxlength: 80 })
  name: string;

  @Prop({ required: true, min: 1, max: 99, validate: Number.isInteger })
  number: number;
}

export type PlayerDocument = HydratedDocument<Player>;
export const PlayerSchema = SchemaFactory.createForClass(Player);

PlayerSchema.index({ teamId: 1, number: 1 }, { unique: true });
