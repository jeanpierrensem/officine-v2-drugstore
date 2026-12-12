import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE } from '../../core/auth/auth.models';
import {
  Order,
  OrderLine,
  OrderLineRequest,
  OrderRequest,
  Product,
  ProductPrintRequest,
  ProductRequest,
  Receipt,
  ReceiptRequest,
  ReorderSuggestion,
} from './procurement.models';

@Injectable({ providedIn: 'root' })
export class ProductsApi {
  private readonly http = inject(HttpClient);
  list = (): Observable<Product[]> => this.http.get<Product[]>(`${API_BASE}/products`);
  create = (dto: ProductRequest): Observable<Product> => this.http.post<Product>(`${API_BASE}/products`, dto);
  update = (dto: ProductRequest): Observable<Product> => this.http.put<Product>(`${API_BASE}/products`, dto);
  delete = (id: number): Observable<void> => this.http.delete<void>(`${API_BASE}/products/${id}`);
  photo = (id: number): Observable<Blob> => this.http.get(`${API_BASE}/products/${id}/photo`, { responseType: 'blob' });
  uploadPhoto = (id: number, file: File): Observable<Product> => {
    const body = new FormData();
    body.append('file', file);
    return this.http.post<Product>(`${API_BASE}/products/${id}/photo`, body);
  };
  deletePhoto = (id: number): Observable<Product> => this.http.delete<Product>(`${API_BASE}/products/${id}/photo`);
  exportPdf = (productIds: number[]): Observable<Blob> =>
    this.http.post(`${API_BASE}/products/export/pdf`, { productIds }, { responseType: 'blob' });
  printPdf = (dto: ProductPrintRequest): Observable<Blob> =>
    this.http.post(`${API_BASE}/products/print/pdf`, dto, { responseType: 'blob' });
}

@Injectable({ providedIn: 'root' })
export class OrdersApi {
  private readonly http = inject(HttpClient);
  list = (): Observable<Order[]> => this.http.get<Order[]>(`${API_BASE}/orders`);
  create = (dto: OrderRequest): Observable<Order> => this.http.post<Order>(`${API_BASE}/orders`, dto);
  update = (dto: OrderRequest): Observable<Order> => this.http.put<Order>(`${API_BASE}/orders`, dto);
  delete = (id: number): Observable<void> => this.http.delete<void>(`${API_BASE}/orders/${id}`);
  lines = (orderId: number): Observable<OrderLine[]> =>
    this.http.get<OrderLine[]>(`${API_BASE}/order-details/by-order/${orderId}`);
  createLine = (dto: OrderLineRequest): Observable<OrderLine> =>
    this.http.post<OrderLine>(`${API_BASE}/order-details`, dto);
  updateLine = (dto: OrderLineRequest): Observable<OrderLine> =>
    this.http.put<OrderLine>(`${API_BASE}/order-details`, dto);
  deleteLine = (id: number): Observable<void> => this.http.delete<void>(`${API_BASE}/order-details/${id}`);
}

@Injectable({ providedIn: 'root' })
export class ReceiptsApi {
  private readonly http = inject(HttpClient);
  list = (): Observable<Receipt[]> => this.http.get<Receipt[]>(`${API_BASE}/receipt-details`);
  create = (dto: ReceiptRequest): Observable<Receipt> => this.http.post<Receipt>(`${API_BASE}/receipt-details`, dto);
  update = (dto: ReceiptRequest): Observable<Receipt> => this.http.put<Receipt>(`${API_BASE}/receipt-details`, dto);
  delete = (id: number): Observable<void> => this.http.delete<void>(`${API_BASE}/receipt-details/${id}`);
}

@Injectable({ providedIn: 'root' })
export class ReorderApi {
  private readonly http = inject(HttpClient);
  suggestions = (
    historyDays: number,
    leadTimeDays: number,
    includeOk: boolean,
    seasonality: boolean,
  ): Observable<ReorderSuggestion[]> =>
    this.http.get<ReorderSuggestion[]>(`${API_BASE}/reappro/suggestions`, {
      params: { historyDays, leadTimeDays, includeOk, seasonality },
    });
}
