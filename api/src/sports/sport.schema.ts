import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';

@Schema({ timestamps: true, versionKey: 'version' })
export class Sport {
  @Prop({ required: true, trim: true, minlength: 2, maxlength: 60 })
  name: string;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'Sport', default: null })
  parentId: Types.ObjectId | null;
}

export type SportDocument = HydratedDocument<Sport>;
export const SportSchema = SchemaFactory.createForClass(Sport);

SportSchema.index({ parentId: 1, name: 1 }, { unique: true });
