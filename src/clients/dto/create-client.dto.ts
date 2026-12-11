export class CreateClientDto {
  userId!: string;
  firstName!: string;
  lastName?: string;
  countryCode?: string;
  phoneCode!: string;
  phoneNumber!: string;
}
